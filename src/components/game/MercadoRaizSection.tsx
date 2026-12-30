import React, { useMemo, useState } from 'react';
import {
  listBosmanTargets,
  listUserExpiringPlayers,
} from '../../game/mercadoRaizEngine';
import type { GameState } from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';

interface MercadoRaizSectionProps {
  state: GameState;
  onSignBosman: (fromClubId: string, playerId: string, weeklyWage?: number) => string;
  onExerciseLoanOption: (loanId: string) => string;
  onRenewOwnPlayer?: (playerId: string) => void;
}

function formatBRLShort(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(2)}M`;
  return `R$ ${Math.round(v / 1_000)}k`;
}

export function MercadoRaizSection({
  state,
  onSignBosman,
  onExerciseLoanOption,
  onRenewOwnPlayer,
}: MercadoRaizSectionProps) {
  const [feedback, setFeedback] = useState<string | null>(null);

  const bosmanTargets = useMemo(() => listBosmanTargets(state, 8), [state]);
  const userExpiring = useMemo(() => listUserExpiringPlayers(state).slice(0, 6), [state]);
  const pendingArrivals = useMemo(
    () => (state.pendingPreContracts ?? []).filter((pc) => !pc.settled && pc.toClubId === state.userClubId),
    [state.pendingPreContracts, state.userClubId]
  );
  const activeOptionLoans = useMemo(
    () =>
      (state.loans ?? []).filter(
        (l) => l.toClubId === state.userClubId && (l.buyOptionFee ?? 0) > 0 && !l.buyOptionExercised
      ),
    [state.loans, state.userClubId]
  );

  return (
    <section
      aria-label="Mercado Raiz: Lei Bosman e Opções de Compra"
      className="stadium-panel p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-[#FFC53D]">
            Mercado Raiz · Pré-Contratos (Lei Bosman) e Opções de Compra
          </h3>
          <p className="text-xs text-[#9EB2C9]">
            Garanta atletas em fim de contrato sem pagar passe ou exerça cláusulas de empréstimo
          </p>
        </div>
        <span className="text-xs text-[#9EB2C9] tabular-nums">
          {bosmanTargets.length} alvos Bosman · {pendingArrivals.length} pré-contrato(s) fechado(s)
        </span>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-[3px] border border-[#36D399]/35 bg-[#16231C] px-3 py-2 text-xs text-[#A7F3D0]"
        >
          {feedback}
        </div>
      )}

      {/* Active Incoming Loans with Buy Option */}
      {activeOptionLoans.length > 0 && (
        <div className="rounded-[4px] border border-[#6CC4F5]/25 bg-[#191C1A] p-3 space-y-2">
          <div className="text-xs font-bold text-[#6CC4F5] uppercase tracking-wide">
            Empréstimos com Opção de Compra Fixada
          </div>
          <div className="space-y-2">
            {activeOptionLoans.map((loan) => (
              <div
                key={loan.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-white/10 pb-2 last:border-b-0 last:pb-0"
              >
                <div>
                  <span className="font-bold text-white">{loan.playerName}</span>
                  <span className="text-[#9EB2C9] tabular-nums">
                    {' '}
                    · Restam {loan.weeksRemaining} sem. · Opção fixada:{' '}
                    <strong className="text-[#FFC53D]">{formatBRLShort(loan.buyOptionFee ?? 0)}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedback(onExerciseLoanOption(loan.id))}
                  className="min-h-[38px] rounded-md bg-[#1D6F52] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#238563] whitespace-nowrap shrink-0"
                >
                  Exercer Opção ({formatBRLShort(loan.buyOptionFee ?? 0)})
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* User's Own Expiring Players Alert */}
      {userExpiring.length > 0 && (
        <div className="rounded-lg border border-[#F59E0B]/30 bg-[#23190B]/80 p-3 space-y-1.5">
          <div className="text-xs font-bold text-[#FFC53D]">
            Alerta de Pré-Contrato no Seu Elenco ({userExpiring.length} em último ano)
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
            {userExpiring.map((p) => (
              <div key={p.id} className="inline-flex items-center gap-2">
                <span className="text-white">
                  {p.shortName} <span className="text-[#9EB2C9]">({POSITION_LABEL_PT[p.position]} · OVR {p.overall})</span>
                </span>
                {onRenewOwnPlayer && (
                  <button
                    type="button"
                    onClick={() => {
                      onRenewOwnPlayer(p.id);
                      setFeedback(`Renovação iniciada/concluída para proteger ${p.shortName}.`);
                    }}
                    className="focus-ring inline-flex shrink-0 items-center whitespace-nowrap rounded-[3px] px-1.5 py-0.5 text-[11px] font-bold leading-none text-[#A9C7FF] transition-colors hover:bg-white/[0.06] hover:text-white"
                  >
                    Renovar
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bosman Targets Grid */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {bosmanTargets.map((item) => (
          <div
            key={item.player.id}
            className="rounded-lg border border-white/10 bg-[#191C1A]/80 p-2.5 flex flex-col justify-between gap-2"
          >
            <div>
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-xs font-bold text-white truncate">
                  {item.player.shortName}
                </span>
                <span className="font-display text-sm font-bold text-[#36D399] tabular-nums">
                  {item.player.overall}
                </span>
              </div>
              <div className="text-[11px] text-[#9EB2C9] mt-0.5 tabular-nums">
                {POSITION_LABEL_PT[item.player.position]} · {item.player.age}a · {item.clubShort}
              </div>
              <div className="text-[11px] text-[#C6D4E5] mt-1 tabular-nums">
                Passe: <strong className="text-[#36D399]">R$ 0</strong> · Salário:{' '}
                {formatBRLShort(item.minWeeklyWage)}/sem
              </div>
            </div>
            <button
              type="button"
              disabled={item.alreadySignedByUser}
              onClick={() =>
                setFeedback(onSignBosman(item.clubId, item.player.id, item.minWeeklyWage))
              }
              className="w-full min-h-[38px] rounded-md bg-[#2E7CF6] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#3B88FF] disabled:bg-[#1D6F52] disabled:opacity-80 transition-colors"
            >
              {item.alreadySignedByUser ? 'Pré-Contrato Assinado' : 'Assinar Pré-Contrato'}
            </button>
          </div>
        ))}
      </div>

      {/* Pending Bosman Arrivals */}
      {pendingArrivals.length > 0 && (
        <div className="border-t border-white/10 pt-2 text-xs text-[#C6D4E5] flex flex-wrap gap-x-4 gap-y-1">
          <span className="font-bold text-[#36D399]">Chegam grátis em {state.seasonYear + 1}:</span>
          {pendingArrivals.map((pc) => (
            <span key={pc.id} className="tabular-nums">
              {pc.playerName} ({POSITION_LABEL_PT[pc.position]} · OVR {pc.overall} · ex-{pc.fromClubName})
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
