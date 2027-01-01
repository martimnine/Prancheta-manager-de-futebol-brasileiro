import React, { Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CloseCrossIcon,
  HandshakeDealIcon,
  MinusSignIcon,
  PlusSignIcon,
  StaffBriefcaseIcon,
} from './PranchetaIcons';
import { isWebGLAvailableSafe } from '../../game/ceremonyHelpers';
import { formatCurrencyBRL, formatCurrencyShortBRL } from '../../game/simulationLoop';
import { DEFAULT_TRANSFER_CLAUSE_CONFIG } from '../../game/transferClauses';
import type {
  BiddingWarState,
  Club,
  CoachAppearance,
  GameState,
  NegotiationSession,
  Player,
} from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';
import type { NegotiationMood } from './PressConference3DStage';

const LazyNegotiation3DStage = React.lazy(() =>
  import('./PressConference3DStage').then((m) => ({ default: m.Negotiation3DStage }))
);

import {
  evaluateStructuredOfferValue,
  evaluateSwapPlayerForClub,
  getTransferWindowStatus,
} from '../../game/marketDealsEngine';
import { evaluateBiddingWarEntry } from '../../game/mercadoRaizEngine';

interface NegotiationModalProps {
  isOpen: boolean;
  allState?: GameState;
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
    installmentCount?: 0 | 2 | 3;
    installmentTotal?: number;
    appearanceBonusAmount?: number;
    appearanceBonusMatches?: number;
    swapPlayerId?: string | null;
  }) => void;
  onSignLoanWithOption?: (
    clubId: string,
    playerId: string,
    opts: { loanFee: number; buyOptionFee: number }
  ) => string | void;
  onClose: () => void;
}

export function NegotiationModal({
  isOpen,
  allState,
  userClub,
  sellerClub,
  player,
  activeSession,
  coachAppearance,
  clubPrimary,
  economyMode = false,
  onSubmitOffer,
  onSignLoanWithOption,
  onClose,
}: NegotiationModalProps) {
  const baseAsking = player ? Math.round(player.marketValue * 1.15) : 1_000_000;
  const sessionMatches =
    activeSession &&
    sellerClub &&
    player &&
    activeSession.clubId === sellerClub.id &&
    activeSession.playerId === player.id;

  const [dealMode, setDealMode] = useState<'buy' | 'loan_option'>('buy');
  const [offerAmount, setOfferAmount] = useState<number>(baseAsking);
  const [sellOnRateBps, setSellOnRateBps] = useState<number>(0);
  const [releaseClauseAmount, setReleaseClauseAmount] = useState<number>(0);
  const [installmentCount, setInstallmentCount] = useState<0 | 2 | 3>(0);
  const [appearanceBonusAmount, setAppearanceBonusAmount] = useState<number>(0);
  const [swapPlayerId, setSwapPlayerId] = useState<string>('');
  const [biddingWar, setBiddingWar] = useState<BiddingWarState | null>(null);
  const [biddingWarResolved, setBiddingWarResolved] = useState<boolean>(false);

  useEffect(() => {
    if (!player) return;
    if (sessionMatches && activeSession?.counterOffer) {
      setOfferAmount(activeSession.counterOffer);
    } else {
      setOfferAmount(Math.round(player.marketValue * 1.05));
    }
    setDealMode('buy');
    setSellOnRateBps(0);
    setReleaseClauseAmount(0);
    setInstallmentCount(0);
    setAppearanceBonusAmount(0);
    setSwapPlayerId('');
    setBiddingWar(null);
    setBiddingWarResolved(false);
  }, [player?.id, sellerClub?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !sellerClub || !player) return null;

  const marketOpen = allState ? getTransferWindowStatus(allState.currentDay).isOpen : true;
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
  const show3DRoom = !economyMode && isWebGLAvailableSafe();
  const effectiveClubPrimary = clubPrimary || userClub.colors.primary || '#1D4ED8';
  const stepDelta = Math.max(100_000, Math.round(baseAsking * 0.08 / 50_000) * 50_000);
  const releaseClauseOptions = DEFAULT_TRANSFER_CLAUSE_CONFIG.releaseClauseMultipliers.map((multiple) => ({
    amount: Math.round(player.marketValue * multiple),
    multiple,
  }));
  const swapEval = evaluateSwapPlayerForClub(userClub, swapPlayerId || null);
  const installmentTotal =
    installmentCount > 0 ? Math.round((offerAmount * 0.4) / 50_000) * 50_000 : 0;
  const upfrontCash = Math.max(0, offerAmount - installmentTotal);
  const structuredSummary = evaluateStructuredOfferValue({
    upfrontCash,
    installmentCount,
    installmentTotal,
    appearanceBonusAmount,
    swapCreditValue: swapEval.creditValue,
  });
  const cashOutlay = structuredSummary.immediateCashOutlay;
  const remainingBudget = userClub.budget - cashOutlay;
  const eligibleSwapPlayers = userClub.players
    .filter((p) => p.status === 'active' && p.position !== 'GK')
    .sort((a, b) => b.marketValue - a.marketValue);
  const bonusOptionSmall = Math.max(250_000, Math.round((baseAsking * 0.12) / 50_000) * 50_000);
  const bonusOptionMed = Math.max(500_000, Math.round((baseAsking * 0.22) / 50_000) * 50_000);

  return createPortal(
    (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="neg-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/80 p-2.5 sm:p-4"
    >
      <div
        className="stadium-panel cut-corner-card flex max-h-[calc(100dvh-1.25rem)] w-full max-w-xl flex-col overflow-hidden sm:max-h-[92dvh]"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2">
            <HandshakeDealIcon className="h-4 w-4" style={{ color: 'var(--color-info)' }} aria-hidden="true" />
            <h2 id="neg-modal-title" className="font-display text-lg font-bold uppercase tracking-wide">
              Mesa de Negociação · Transferência
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fechar negociação"
            onClick={onClose}
            className="focus-ring flex h-10 w-10 items-center justify-center rounded-[9px] hover:bg-white/10 sm:h-auto sm:w-auto sm:p-1.5"
          >
            <CloseCrossIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-2.5 sm:px-5 sm:py-3">
        {/* FIFA-style 3D Executive Negotiation Room */}
        {show3DRoom && (
          <div className="relative mt-2 overflow-hidden rounded-[10px] border border-white/10 bg-[#111412] [@media(max-height:540px)]:max-h-[120px]">
            <Suspense
              fallback={
                <div className="flex h-[150px] items-center justify-center text-xs text-[#9EB2C9] [@media(max-height:540px)]:h-[110px]">
                  Preparando sala de reunião 3D...
                </div>
              }
            >
              <LazyNegotiation3DStage
                negotiationMood={negotiationMood}
                clubPrimary={effectiveClubPrimary}
                sellerClubPrimary={sellerClub.colors.primary}
                coachAppearance={coachAppearance}
                sellerSeed={`director-${sellerClub.id}`}
                economyMode={economyMode}
              />
            </Suspense>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 py-2 text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-white/90">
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
        <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[10px] font-bold uppercase tabular-nums sm:gap-2 sm:text-[11px]">
          {[
            { step: 1, shortLabel: '1. Proposta', label: '1. Proposta' },
            { step: 2, shortLabel: '2. Contraprop.', label: '2. Contraproposta' },
            { step: 3, shortLabel: '3. Fechar', label: '3. Fechamento' },
          ].map((s) => {
            const active =
              (s.step === 1 && currentRound === 0) ||
              (s.step === 2 && currentRound >= 1 && !isRejected) ||
              (s.step === 3 && currentRound >= 3);
            return (
              <div
                key={s.step}
                className="flex min-w-0 items-center justify-center truncate rounded px-1.5 py-1.5 sm:px-2 sm:py-1"
                style={{
                  backgroundColor: active ? 'var(--color-info)' : 'var(--color-panel-alt)',
                  color: active ? 'var(--color-on-info)' : 'var(--color-text-secondary)',
                }}
              >
                <span className="truncate sm:hidden">{s.shortLabel}</span>
                <span className="hidden truncate sm:inline">{s.label}</span>
              </div>
            );
          })}
        </div>

        {/* Deal Mode Switch: Permanent Buy vs Loan with Fixed Buy Option */}
        {onSignLoanWithOption && (
          <div className="mt-3 flex items-center gap-1 rounded-lg bg-black/30 p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setDealMode('buy')}
              className={`min-h-[38px] flex-1 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                dealMode === 'buy'
                  ? 'p-selected text-white'
                  : 'text-[#A8ACA8] hover:text-white'
              }`}
            >
              Compra Definitiva
            </button>
            <button
              type="button"
              onClick={() => setDealMode('loan_option')}
              className={`min-h-[38px] flex-1 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                dealMode === 'loan_option'
                  ? 'bg-[#1D6F52] text-white'
                  : 'text-[#9EB2C9] hover:text-white'
              }`}
            >
              Empréstimo com Opção de Compra
            </button>
          </div>
        )}

        {/* Bidding War Live Rival Alert */}
        {biddingWar && biddingWar.status === 'active' && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-[#F59E0B]/50 bg-[#2A1907] p-3 text-xs space-y-2"
          >
            <div className="font-bold text-[#FFC53D]">
              Guerra de Propostas! {biddingWar.rivalClubName} ({biddingWar.rivalShortName}) entrou no leilão
            </div>
            <p className="text-[#FDE68A] tabular-nums">
              O rival colocou <strong>{formatCurrencyBRL(biddingWar.rivalBid)}</strong> na mesa por{' '}
              <strong>{player.shortName}</strong>. Você cobre a oferta para vencer o leilão ou recua?
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const matched = Math.round((biddingWar.rivalBid * 1.04) / 50_000) * 50_000;
                  setOfferAmount(matched);
                  setBiddingWar({ ...biddingWar, status: 'won' });
                  setBiddingWarResolved(true);
                }}
                className="min-h-[38px] rounded-md bg-[#D97706] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#F59E0B]"
              >
                Cobrir Leilão ({formatCurrencyShortBRL(Math.round((biddingWar.rivalBid * 1.04) / 50_000) * 50_000)})
              </button>
              <button
                type="button"
                onClick={() => {
                  setBiddingWar({ ...biddingWar, status: 'lost' });
                  onClose();
                }}
                className="min-h-[38px] rounded-md border border-white/20 bg-black/30 px-3 py-1.5 text-xs font-semibold text-white hover:bg-black/50"
              >
                Recuar do Leilão
              </button>
            </div>
          </div>
        )}

        {/* Loan with Buy Option Summary Box */}
        {dealMode === 'loan_option' && (
          <div className="mt-3 rounded-lg border border-[#36D399]/35 bg-[#16231C] p-3 text-xs space-y-2">
            <div className="font-bold text-[#36D399]">
              Proposta de Empréstimo com Opção de Compra Fixada (26 semanas)
            </div>
            <div className="grid grid-cols-2 gap-2 tabular-nums">
              <div>
                <div className="text-[11px] text-[#9EB2C9]">Taxa de empréstimo hoje</div>
                <div className="text-sm font-bold tabular-nums text-white">
                  {formatCurrencyBRL(
                    Math.max(100_000, Math.round((player.marketValue * 0.14) / 25_000) * 25_000)
                  )}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9EB2C9]">Opção de compra travada</div>
                <div className="text-sm font-bold tabular-nums text-[#FFC53D]">
                  {formatCurrencyBRL(
                    Math.max(250_000, Math.round((player.marketValue * 1.15) / 50_000) * 50_000)
                  )}
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#C6D4E5]">
              Você traz o atleta agora pagando só a taxa de empréstimo e pode exercer a compra definitiva quando quiser em Clube → Mercado.
            </p>
          </div>
        )}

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
                <span className="mr-1.5 font-semibold tabular-nums" style={{ color: 'var(--color-info)' }}>
                  {POSITION_LABEL_PT[player.position]}
                </span>
                {player.name}
              </div>
              <div style={{ color: 'var(--color-text-secondary)' }}>
                {sellerClub.name} · {player.age} anos · GER {player.overall} · POT {player.potential}
              </div>
            </div>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>Pedida estimada</div>
            <div className="text-sm font-bold" style={{ color: 'var(--color-action)' }}>
              {formatCurrencyBRL(baseAsking)}
            </div>
          </div>
        </div>

        {/* Leitura da Mesa (Clube Vendedor · Empresário · Jogador) + Termômetro da Operação */}
        {(() => {
          const activeSquad = userClub.players.filter((p) => p.status === 'active');
          const avgOvr = activeSquad.length
            ? activeSquad.reduce((acc, p) => acc + p.overall, 0) / activeSquad.length
            : 70;
          const topWage = activeSquad.length
            ? Math.max(...activeSquad.map((p) => p.weeklyWage))
            : 40_000;
          const budgetPct =
            userClub.budget > 0
              ? Math.min(100, Math.max(0, Math.round((cashOutlay / userClub.budget) * 100)))
              : 100;
          const wagePressure = player.weeklyWage > topWage * 1.15 ? 24 : player.weeklyWage > topWage * 0.9 ? 12 : 4;
          const riskPct = Math.min(
            100,
            Math.max(
              8,
              Math.round(budgetPct * 0.65 + wagePressure + (player.age >= 31 ? 14 : 0))
            )
          );
          const ovrDelta = Math.round(player.overall - avgOvr);
          const lockerImpactPct = Math.min(
            96,
            Math.max(24, 56 + ovrDelta * 4 - (player.weeklyWage > topWage * 1.2 ? 16 : 0))
          );
          const lockerImpactText =
            player.weeklyWage > topWage * 1.2
              ? 'Atenção ao teto salarial do elenco'
              : ovrDelta >= 4
                ? `+${Math.min(18, ovrDelta * 2)}% Moral · Reforço de peso`
                : ovrDelta >= 0
                  ? 'Encaixe equilibrado no grupo'
                  : 'Composição de elenco e rotação';
          const riskLabel =
            riskPct >= 75 ? 'Crítico' : riskPct >= 50 ? 'Elevado' : 'Controlado';
          const playerInterest =
            userClub.reputation >= sellerClub.reputation + 5
              ? 'Forte interesse em vestir a camisa e brigar por títulos.'
              : userClub.reputation + 8 >= sellerClub.reputation
                ? 'Aberto ao projeto esportivo se houver espaço no time.'
                : 'Exige proposta convincente para deixar o clube atual.';

          return (
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="rounded-[6px] border border-white/[0.08] bg-[#191C1A] p-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#E6B84C]">
                    Clube Vendedor
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#E1E3DF]">
                    Pede <strong className="tabular-nums">{formatCurrencyShortBRL(baseAsking)}</strong>{' '}
                    {sellOnRateBps > 0 ? `com ${(sellOnRateBps / 100).toFixed(0)}% de mais-valia.` : 'pela liberação.'}
                  </p>
                </div>
                <div className="rounded-[6px] border border-white/[0.08] bg-[#191C1A] p-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#F87171]">
                    Empresário
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#E1E3DF]">
                    Salário <strong className="tabular-nums">{formatCurrencyShortBRL(player.weeklyWage)}/sem</strong>
                    {player.weeklyWage > topWage ? ' acima do teto atual.' : ' dentro da folha.'}
                  </p>
                </div>
                <div className="rounded-[6px] border border-white/[0.08] bg-[#191C1A] p-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#4ADE80]">
                    Jogador
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#E1E3DF]">{playerInterest}</p>
                </div>
              </div>

              <div className="rounded-[6px] border border-white/[0.08] bg-[#191C1A] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#A8ACA8]">
                    Termômetro da Operação
                  </span>
                  <span className="text-[10px] font-semibold tabular-nums text-[#A8ACA8]">
                    Caixa restante: {formatCurrencyShortBRL(Math.max(0, remainingBudget))}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <div className="flex items-center justify-between text-[10px] tabular-nums">
                      <span className="text-[#A8ACA8]">Orçamento</span>
                      <span
                        className="font-bold"
                        style={{ color: budgetPct > 85 ? '#F87171' : budgetPct > 60 ? '#E6B84C' : '#4ADE80' }}
                      >
                        {budgetPct}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-sm bg-[#111412]">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${budgetPct}%`,
                          backgroundColor: budgetPct > 85 ? '#B91C1C' : budgetPct > 60 ? '#D97706' : '#2E6F40',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[10px] tabular-nums">
                      <span className="text-[#A8ACA8]">Risco Financeiro</span>
                      <span
                        className="font-bold"
                        style={{ color: riskPct >= 75 ? '#F87171' : riskPct >= 50 ? '#E6B84C' : '#4ADE80' }}
                      >
                        {riskPct}% · {riskLabel}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-sm bg-[#111412]">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${riskPct}%`,
                          backgroundColor: riskPct >= 75 ? '#B91C1C' : riskPct >= 50 ? '#D97706' : '#2E6F40',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[10px] tabular-nums">
                      <span className="text-[#A8ACA8]">Vestiário</span>
                      <span className="truncate pl-1 font-bold text-[#4ADE80]">
                        {ovrDelta >= 0 ? `+${ovrDelta} GER` : `${ovrDelta} GER`}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-sm bg-[#111412]">
                      <div
                        className="h-full bg-[#2E6F40] transition-all"
                        style={{ width: `${lockerImpactPct}%` }}
                      />
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-[#A8ACA8]">{lockerImpactText}</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Director Patience Bar */}
        <div className="mt-3 text-xs">
          <div className="flex items-center justify-between tabular-nums">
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
          <div
            className="stadium-panel-alt mt-3 rounded-[5px] border p-3 text-xs"
            style={{ borderColor: isRejected ? 'rgba(239,68,68,0.45)' : 'rgba(255,197,61,0.45)' }}
          >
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
                className="focus-ring mt-2 inline-flex min-h-[38px] items-center rounded px-1 text-left font-bold underline sm:min-h-0"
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
              <span className="text-base font-bold tabular-nums" style={{ color: 'var(--color-info)' }}>
                {formatCurrencyBRL(offerAmount)}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                aria-label="Diminuir oferta"
                onClick={() => setOfferAmount((v) => Math.max(200_000, v - stepDelta))}
                className="stadium-panel focus-ring flex min-h-[42px] min-w-[42px] items-center justify-center rounded-[9px] p-2 hover:brightness-110 sm:min-h-0 sm:min-w-0"
              >
                <MinusSignIcon className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={Math.max(200_000, Math.round(baseAsking * 0.55))}
                max={Math.round(baseAsking * 1.45)}
                step={50_000}
                value={offerAmount}
                onChange={(e) => setOfferAmount(Number(e.target.value))}
                className="h-7 flex-1 accent-[#6CC4F5] sm:h-auto"
              />
              <button
                type="button"
                aria-label="Aumentar oferta"
                onClick={() => setOfferAmount((v) => v + stepDelta)}
                className="stadium-panel focus-ring flex min-h-[42px] min-w-[42px] items-center justify-center rounded-[9px] p-2 hover:brightness-110 sm:min-h-0 sm:min-w-0"
              >
                <PlusSignIcon className="h-4 w-4" />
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
                className="focus-ring mt-1 min-h-[40px] w-full rounded bg-black/30 px-2 py-1 text-xs sm:min-h-0"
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
                className="focus-ring mt-1 min-h-[40px] w-full rounded bg-black/30 px-2 py-1 text-xs sm:min-h-0"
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

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="stadium-panel-alt block p-2.5">
              <span className="block font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                Pagamento
              </span>
              <select
                aria-label="Forma de pagamento da transferência"
                value={installmentCount}
                onChange={(e) => setInstallmentCount(Number(e.target.value) as 0 | 2 | 3)}
                className="focus-ring mt-1 min-h-[40px] w-full rounded bg-black/30 px-2 py-1 text-xs sm:min-h-0"
              >
                <option value={0}>100% à vista</option>
                <option value={2}>60% entrada + 2× (30/60d)</option>
                <option value={3}>60% entrada + 3× (30/60/90d)</option>
              </select>
              <span className="mt-1 block text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                {installmentCount > 0
                  ? `Entrada ${formatCurrencyShortBRL(upfrontCash)} + ${installmentCount}× de ${formatCurrencyShortBRL(Math.round(installmentTotal / installmentCount))}`
                  : 'Liquidação imediata em caixa.'}
              </span>
            </label>

            <label className="stadium-panel-alt block p-2.5">
              <span className="block font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                Bônus por 15 jogos
              </span>
              <select
                aria-label="Bônus por aparições"
                value={appearanceBonusAmount}
                onChange={(e) => setAppearanceBonusAmount(Number(e.target.value))}
                className="focus-ring mt-1 min-h-[40px] w-full rounded bg-black/30 px-2 py-1 text-xs sm:min-h-0"
              >
                <option value={0}>Sem bônus por jogos</option>
                <option value={bonusOptionSmall}>+{formatCurrencyShortBRL(bonusOptionSmall)} (15 jogos)</option>
                <option value={bonusOptionMed}>+{formatCurrencyShortBRL(bonusOptionMed)} (15 jogos)</option>
              </select>
              <span className="mt-1 block text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                Pago automaticamente quando o atleta completar 15 partidas.
              </span>
            </label>

            <label className="stadium-panel-alt block p-2.5">
              <span className="block font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                Incluir troca de atleta
              </span>
              <select
                aria-label="Jogador oferecido na troca"
                value={swapPlayerId}
                onChange={(e) => setSwapPlayerId(e.target.value)}
                className="focus-ring mt-1 min-h-[40px] w-full rounded bg-black/30 px-2 py-1 text-xs sm:min-h-0"
              >
                <option value="">Somente dinheiro</option>
                {eligibleSwapPlayers.slice(0, 14).map((p) => (
                  <option key={p.id} value={p.id}>
                    {POSITION_LABEL_PT[p.position]} · {p.shortName} (GER {p.overall} · {formatCurrencyShortBRL(Math.round(p.marketValue * 0.88))})
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-[10px]" style={{ color: swapEval.error ? 'var(--color-danger)' : 'var(--color-text-secondary)' }}>
                {swapEval.error
                  ? swapEval.error
                  : swapEval.player
                    ? `Crédito de troca: +${formatCurrencyShortBRL(swapEval.creditValue)}`
                    : 'Abate o valor em dinheiro enviando atleta do elenco.'}
              </span>
            </label>
          </div>

        </div>
        </div>

        <div className="shrink-0 space-y-2 border-t border-white/10 bg-[#151816]/95 px-3.5 py-2.5 sm:px-5 sm:py-3">
          {dealMode === 'loan_option' && onSignLoanWithOption ? (
            (() => {
              const loanFee = Math.max(
                100_000,
                Math.round((player.marketValue * 0.14) / 25_000) * 25_000
              );
              const buyOptionFee = Math.max(
                250_000,
                Math.round((player.marketValue * 1.15) / 50_000) * 50_000
              );
              const afterLoanBudget = userClub.budget - loanFee;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                  <span style={{ color: 'var(--color-text-secondary)' }}>
                    Taxa hoje: <strong>-{formatCurrencyShortBRL(loanFee)}</strong> · Opção fixada:{' '}
                    <strong style={{ color: 'var(--color-warning)' }}>
                      {formatCurrencyShortBRL(buyOptionFee)}
                    </strong>
                  </span>
                  <span style={{ color: afterLoanBudget >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                    Saldo pós-acordo: {formatCurrencyShortBRL(afterLoanBudget)}
                  </span>
                </div>
              );
            })()
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
              <span style={{ color: 'var(--color-text-secondary)' }}>
                Entrada hoje: <strong>-{formatCurrencyShortBRL(cashOutlay)}</strong> · Pacote na mesa:{' '}
                <strong style={{ color: 'var(--color-info)' }}>
                  {formatCurrencyShortBRL(structuredSummary.effectiveOfferValue)}
                </strong>
              </span>
              <span style={{ color: remainingBudget >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                Saldo pós-acordo: {formatCurrencyShortBRL(remainingBudget)}
              </span>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="stadium-panel-alt focus-ring min-h-[42px] flex-1 rounded-[9px] px-4 py-2 text-xs font-semibold hover:brightness-110 sm:min-h-0 sm:flex-initial"
            >
              Cancelar
            </button>
            {dealMode === 'loan_option' && onSignLoanWithOption ? (
              <button
                type="button"
                disabled={
                  userClub.budget <
                  Math.max(100_000, Math.round((player.marketValue * 0.14) / 25_000) * 25_000)
                }
                onClick={() => {
                  const loanFee = Math.max(
                    100_000,
                    Math.round((player.marketValue * 0.14) / 25_000) * 25_000
                  );
                  const buyOptionFee = Math.max(
                    250_000,
                    Math.round((player.marketValue * 1.15) / 50_000) * 50_000
                  );
                  onSignLoanWithOption(sellerClub.id, player.id, { loanFee, buyOptionFee });
                  onClose();
                }}
                className="btn-confirm focus-ring inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-[9px] px-5 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:flex-initial"
              >
                <StaffBriefcaseIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Fechar Empréstimo com Opção</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={
                  !marketOpen ||
                  isRejected ||
                  remainingBudget < 0 ||
                  Boolean(swapEval.error) ||
                  biddingWar?.status === 'active'
                }
                onClick={() => {
                  if (!marketOpen) return;
                  if (allState && !biddingWarResolved && !biddingWar) {
                    const war = evaluateBiddingWarEntry(
                      allState,
                      sellerClub.id,
                      player,
                      structuredSummary.effectiveOfferValue,
                      currentRound + 1
                    );
                    if (war) {
                      setBiddingWar(war);
                      return;
                    }
                  }
                  onSubmitOffer({
                    clubId: sellerClub.id,
                    playerId: player.id,
                    offerAmount: upfrontCash,
                    sellOnRateBps,
                    releaseClauseAmount,
                    installmentCount,
                    installmentTotal,
                    appearanceBonusAmount,
                    appearanceBonusMatches: appearanceBonusAmount > 0 ? 15 : 0,
                    swapPlayerId: swapPlayerId || null,
                  });
                }}
                className="btn-confirm focus-ring inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-[9px] px-5 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:flex-initial"
              >
                <StaffBriefcaseIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Enviar Proposta Oficial</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
    ),
    document.body,
  );
}
