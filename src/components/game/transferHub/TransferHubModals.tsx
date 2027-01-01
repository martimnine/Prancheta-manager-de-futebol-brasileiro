import { useMemo } from 'react';
import { ClubCrest } from '../ClubCrest';
import { CloseCrossIcon } from '../PranchetaIcons';
import {
  filterSearchEntries,
  formatCurrencyM,
  formatWageK,
  getOverallBandTextClass,
  type HubPositionFilter,
  type TransferHubEntry,
  type TransferWindowMeta,
  type WorldTransferMove,
} from './transferHubAdapter';

interface ActionsModalProps {
  entry: TransferHubEntry;
  marketOpen: boolean;
  isObserved: boolean;
  isFavorite: boolean;
  onClose: () => void;
  onNegotiate: (entry: TransferHubEntry) => void;
  onSignFreeAgent: (playerId: string) => void;
  onToggleObserved: (playerId: string) => void;
  onToggleFavorite: (playerId: string) => void;
  onAcceptIncoming?: (offerId: string) => void;
  onCounterIncoming?: (offerId: string, requestedFee: number) => void;
  onRejectIncoming?: (offerId: string) => void;
  onRenewOwnPlayer?: (playerId: string) => void;
}

export function TransferHubActionsModal({
  entry,
  marketOpen,
  isObserved,
  isFavorite,
  onClose,
  onNegotiate,
  onSignFreeAgent,
  onToggleObserved,
  onToggleFavorite,
  onAcceptIncoming,
  onCounterIncoming,
  onRejectIncoming,
  onRenewOwnPlayer,
}: ActionsModalProps) {
  const incomingOffer = entry.incomingOffer;
  const counterFee = incomingOffer
    ? Math.round((incomingOffer.feeOffer * 1.15) / 50_000) * 50_000
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hub-actions-title"
      onClick={onClose}
    >
      <div
        className="fifa-chamfer-panel w-full max-w-md overflow-hidden border border-white/20 bg-gradient-to-b from-[#1B1F1D] to-[#111412] shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/15 bg-[#F1F5F9] px-5 py-2.5 pr-8 text-[#0F172A]">
          <div>
            <p className="font-display text-[11px] font-bold tracking-[0.1em] text-[#475569]">
              AÇÕES DE TRANSFERÊNCIA
            </p>
            <h2 id="hub-actions-title" className="font-display text-2xl font-extrabold">
              {entry.fullName.toUpperCase()}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ações"
            className="rounded p-1 text-[#475569] hover:bg-slate-200 hover:text-[#0F172A]"
          >
            <CloseCrossIcon className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="space-y-2.5 p-5">
          <div className="mb-2 flex items-center justify-between rounded border border-white/10 bg-[#101311] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2.5">
              {entry.club ? (
                <ClubCrest
                  shortName={entry.club.shortName}
                  colors={entry.club.colors}
                  pattern={entry.club.badgePattern}
                  shape={entry.club.badgeShape}
                  tier={entry.club.tier}
                  size="xs"
                  clubName={entry.club.name}
                />
              ) : (
                <span className="rounded bg-[#38BDF8]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#7DD3FC]">
                  LIVRE
                </span>
              )}
              <div>
                <p className="font-bold text-white">{entry.clubName}</p>
                <p className="tabular-nums text-[#9EA6A1]">
                  {formatCurrencyM(entry.marketValueM)} · {formatWageK(entry.wageK)}
                </p>
              </div>
            </div>
            <span
              className={`font-display text-3xl font-extrabold tabular-nums ${getOverallBandTextClass(
                entry.overall,
                true
              )}`}
            >
              {entry.overall}
            </span>
          </div>

          {incomingOffer ? (
            <>
              <div className="rounded border border-[#A855F7]/40 bg-[#A855F7]/12 p-3 text-xs text-[#F3E8FF]">
                <p className="font-bold">
                  {incomingOffer.buyerClubName} oferece{' '}
                  <span className="tabular-nums text-[#6EE7B7]">
                    {formatCurrencyM(incomingOffer.feeOffer / 1_000_000)}
                  </span>
                </p>
                {incomingOffer.reason && (
                  <p className="mt-1 text-[11px] text-[#E9D5FF]/90">{incomingOffer.reason}</p>
                )}
              </div>

              {onAcceptIncoming && (
                <button
                  type="button"
                  onClick={() => {
                    onAcceptIncoming(incomingOffer.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded border border-[#22C55E]/45 bg-[#22C55E]/15 px-4 py-3 text-sm font-bold text-white hover:bg-[#22C55E]/25"
                >
                  <span>Aceitar proposta</span>
                  <span className="text-xs tabular-nums text-[#6EE7B7]">
                    +{formatCurrencyM(incomingOffer.feeOffer / 1_000_000)}
                  </span>
                </button>
              )}

              {onCounterIncoming && (
                <button
                  type="button"
                  onClick={() => {
                    onCounterIncoming(incomingOffer.id, counterFee);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded border border-[#EAB308]/45 bg-[#EAB308]/15 px-4 py-3 text-sm font-bold text-white hover:bg-[#EAB308]/25"
                >
                  <span>Contraproposta (+15%)</span>
                  <span className="text-xs tabular-nums text-[#FDE047]">
                    {formatCurrencyM(counterFee / 1_000_000)}
                  </span>
                </button>
              )}

              {onRejectIncoming && (
                <button
                  type="button"
                  onClick={() => {
                    onRejectIncoming(incomingOffer.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded border border-[#DC2626]/45 bg-[#DC2626]/15 px-4 py-3 text-sm font-bold text-white hover:bg-[#DC2626]/25"
                >
                  <span>Recusar proposta</span>
                  <span className="text-xs text-[#FCA5A5]">Manter no elenco</span>
                </button>
              )}
            </>
          ) : entry.isOwnSquad ? (
            <>
              {onRenewOwnPlayer && (
                <button
                  type="button"
                  onClick={() => {
                    onRenewOwnPlayer(entry.player.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded bg-gradient-to-r from-[#C0392B] via-[#DC2626] to-[#991B1B] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:brightness-110"
                >
                  <span>Renovar contrato</span>
                  <span className="text-xs tabular-nums text-[#FECACA]">
                    {entry.contractYearsLeft} ano(s) restantes
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onToggleFavorite(entry.player.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-bold text-white hover:bg-white/[0.1]"
              >
                <span>{isFavorite ? 'Remover dos Favoritos' : 'Marcar como Favorito'}</span>
                <span className="text-[#FACC15]">{isFavorite ? '★' : '☆'}</span>
              </button>
            </>
          ) : (
            <>
              {entry.isFreeAgent ? (
                <button
                  type="button"
                  onClick={() => {
                    onSignFreeAgent(entry.player.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded bg-gradient-to-r from-[#15803D] to-[#22C55E] px-4 py-3 text-sm font-extrabold text-[#052010] shadow-md hover:brightness-110"
                >
                  <span>Contratar agente livre</span>
                  <span className="text-xs tabular-nums">
                    {formatWageK(entry.wageK)}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!marketOpen}
                  title={!marketOpen ? 'Janela de transferências fechada' : undefined}
                  onClick={() => {
                    onClose();
                    onNegotiate(entry);
                  }}
                  className="flex w-full items-center justify-between rounded bg-gradient-to-r from-[#C0392B] via-[#DC2626] to-[#991B1B] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>
                    {marketOpen ? 'Negociar transferência' : 'Janela fechada para propostas'}
                  </span>
                  <span className="text-xs tabular-nums text-[#FECACA]">
                    ~{formatCurrencyM(entry.askingPriceM)}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onToggleFavorite(entry.player.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-bold text-white hover:bg-white/[0.1]"
              >
                <span>{isFavorite ? 'Remover dos Favoritos' : 'Marcar como Favorito'}</span>
                <span className="text-[#FACC15]">{isFavorite ? '★' : '☆'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleObserved(entry.player.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-bold text-white hover:bg-white/[0.1]"
              >
                <span>
                  {isObserved ? 'Remover de Adicionados' : 'Adicionar à Lista de Observação'}
                </span>
                <span className={isObserved ? 'text-[#FCA5A5]' : 'text-[#6EE7B7]'}>
                  {isObserved ? '−' : '+'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface SearchModalProps {
  allMarketEntries: readonly TransferHubEntry[];
  observedIds: ReadonlySet<string>;
  marketOpen: boolean;
  query: string;
  sectorFilter: HubPositionFilter;
  freeOnly: boolean;
  onChangeQuery: (q: string) => void;
  onChangeSector: (sector: HubPositionFilter) => void;
  onChangeFreeOnly: (v: boolean) => void;
  onSelectEntry: (entry: TransferHubEntry) => void;
  onToggleObserved: (playerId: string) => void;
  onNegotiate: (entry: TransferHubEntry) => void;
  onSignFreeAgent: (playerId: string) => void;
  onClose: () => void;
}

export function TransferHubSearchModal({
  allMarketEntries,
  observedIds,
  marketOpen,
  query,
  sectorFilter,
  freeOnly,
  onChangeQuery,
  onChangeSector,
  onChangeFreeOnly,
  onSelectEntry,
  onToggleObserved,
  onNegotiate,
  onSignFreeAgent,
  onClose,
}: SearchModalProps) {
  const results = useMemo(
    () => filterSearchEntries(allMarketEntries, query, sectorFilter, freeOnly, 80),
    [allMarketEntries, query, sectorFilter, freeOnly]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hub-search-title"
      onClick={onClose}
    >
      <div
        className="fifa-chamfer-panel flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden border border-white/20 bg-[#141715] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/15 bg-[#F1F5F9] px-5 py-3 pr-8 text-[#0F172A]">
          <div>
            <p className="font-display text-[11px] font-bold tracking-[0.1em] text-[#475569]">
              REDE DE OBSERVAÇÃO GLOBAL
            </p>
            <h2 id="hub-search-title" className="font-display text-2xl font-extrabold">
              PROCURAR JOGADORES
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca"
            className="rounded p-1 text-[#475569] hover:bg-slate-200 hover:text-[#0F172A]"
          >
            <CloseCrossIcon className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-b border-white/10 bg-[#1B1F1D] px-5 py-3">
          <div className="relative min-w-[200px] flex-1">
            <svg
              viewBox="0 0 16 16"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8E9691]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="7" cy="7" r="4.5" />
              <path d="M13.5 13.5l-3.2-3.2" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => onChangeQuery(e.target.value)}
              placeholder="Buscar por nome, clube ou país..."
              aria-label="Buscar por nome, clube ou país"
              className="w-full rounded border border-white/15 bg-[#101311] py-2 pr-3 pl-9 text-xs text-white placeholder-[#8E9691] focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filtrar por setor"
            value={sectorFilter}
            onChange={(e) => onChangeSector(e.target.value as HubPositionFilter)}
            className="rounded border border-white/15 bg-[#101311] px-3 py-2 text-xs font-bold text-white focus:border-[#DC2626] focus:outline-none"
          >
            <option value="ALL">Todas Posições</option>
            <option value="GOL">Goleiros (GOL)</option>
            <option value="DEF">Defesa (DEF)</option>
            <option value="MEI">Meio-Campo (MEI)</option>
            <option value="ATA">Ataque (ATA)</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-white/15 bg-[#101311] px-3 py-2 text-xs font-semibold text-[#E5E9E7]">
            <input
              type="checkbox"
              checked={freeOnly}
              onChange={(e) => onChangeFreeOnly(e.target.checked)}
              className="accent-[#DC2626]"
            />
            <span>Apenas Livres</span>
          </label>

          <span className="text-xs font-bold tabular-nums text-[#FCA5A5]">
            {results.length} exibido(s)
          </span>
        </div>

        <div className="flex-1 divide-y divide-white/[0.07] overflow-y-auto">
          {results.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-[#8E9691]">
              Nenhum atleta encontrado para os filtros aplicados.
            </div>
          ) : (
            results.map((entry) => {
              const added = observedIds.has(entry.player.id);
              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-white/[0.04]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-9 rounded bg-white/10 py-1 text-center font-extrabold tabular-nums text-[#38BDF8]">
                      {entry.positionLabel}
                    </span>
                    {entry.club ? (
                      <ClubCrest
                        shortName={entry.club.shortName}
                        colors={entry.club.colors}
                        pattern={entry.club.badgePattern}
                        shape={entry.club.badgeShape}
                        tier={entry.club.tier}
                        size="xs"
                        clubName={entry.club.name}
                      />
                    ) : (
                      <span className="rounded bg-[#38BDF8]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#7DD3FC]">
                        LIVRE
                      </span>
                    )}
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectEntry(entry);
                          onClose();
                        }}
                        className="truncate text-left text-sm font-bold text-white hover:text-[#FCA5A5]"
                      >
                        {entry.fullName}
                      </button>
                      <p className="text-[11px] text-[#8E9691]">
                        {entry.clubName} · {entry.age} anos · {entry.nationality}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="mr-1 text-right tabular-nums">
                      <span
                        className={`text-sm font-extrabold ${getOverallBandTextClass(
                          entry.overall,
                          true
                        )}`}
                      >
                        GER {entry.overall}
                      </span>
                      <p className="text-[11px] text-[#8E9691]">
                        {entry.isFreeAgent
                          ? formatWageK(entry.wageK)
                          : formatCurrencyM(entry.marketValueM)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleObserved(entry.player.id)}
                      className={`rounded px-3 py-1.5 text-[11px] font-bold transition-colors ${
                        added
                          ? 'border border-[#22C55E]/40 bg-[#22C55E]/15 text-[#86EFAC]'
                          : 'border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]'
                      }`}
                    >
                      {added ? 'Adicionado' : 'Adicionar'}
                    </button>

                    {entry.isFreeAgent ? (
                      <button
                        type="button"
                        onClick={() => {
                          onSignFreeAgent(entry.player.id);
                          onClose();
                        }}
                        className="rounded bg-[#22C55E] px-3 py-1.5 text-[11px] font-extrabold text-[#052010] hover:brightness-110"
                      >
                        Contratar
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!marketOpen}
                        onClick={() => {
                          onClose();
                          onNegotiate(entry);
                        }}
                        className="rounded bg-gradient-to-r from-[#C0392B] to-[#991B1B] px-3 py-1.5 text-[11px] font-extrabold text-white hover:brightness-110 disabled:opacity-40"
                      >
                        Negociar
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

interface WorldModalProps {
  windowMeta: TransferWindowMeta;
  moves: readonly WorldTransferMove[];
  transferNews: ReadonlyArray<{ id: string; title: string; body: string }>;
  onClose: () => void;
}

export function TransferHubWorldModal({
  windowMeta,
  moves,
  transferNews,
  onClose,
}: WorldModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hub-world-title"
      onClick={onClose}
    >
      <div
        className="fifa-chamfer-panel flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden border border-white/20 bg-[#141715] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/15 bg-[#F1F5F9] px-5 py-3 pr-8 text-[#0F172A]">
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 18 18" className="h-5 w-5 text-[#C0392B]" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <circle cx="9" cy="9" r="7" />
              <ellipse cx="9" cy="9" rx="3.2" ry="7" />
              <path d="M2.5 9h13" />
            </svg>
            <h2 id="hub-world-title" className="font-display text-2xl font-extrabold">
              REDE MUNDIAL DE TRANSFERÊNCIAS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Rede Mundial"
            className="rounded p-1 text-[#475569] hover:bg-slate-200 hover:text-[#0F172A]"
          >
            <CloseCrossIcon className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded border border-white/10 bg-[#1B1F1D] p-3">
              <p className="text-[10px] font-bold text-[#9EA6A1]">JANELA</p>
              <p className="mt-1 font-display text-xl font-extrabold tabular-nums text-[#22C55E]">
                {windowMeta.statusLabel}
                {windowMeta.isOpen ? ` · ${windowMeta.daysRemaining}d` : ''}
              </p>
            </div>
            <div className="rounded border border-white/10 bg-[#1B1F1D] p-3">
              <p className="text-[10px] font-bold text-[#9EA6A1]">ORÇAMENTO</p>
              <p className="mt-1 font-display text-xl font-extrabold tabular-nums text-white">
                {formatCurrencyM(windowMeta.budgetM)}
              </p>
            </div>
            <div className="rounded border border-white/10 bg-[#1B1F1D] p-3">
              <p className="text-[10px] font-bold text-[#9EA6A1]">ELENCO</p>
              <p className="mt-1 font-display text-xl font-extrabold tabular-nums text-white">
                {windowMeta.squadCount}/{windowMeta.squadMax}
              </p>
            </div>
          </div>

          {moves.length > 0 ? (
            <div className="divide-y divide-white/[0.07] rounded border border-white/10 bg-[#101311]">
              {moves.map((mv) => (
                <div key={mv.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="font-bold text-white">
                      {mv.playerName}{' '}
                      <span className="tabular-nums text-[#38BDF8]">{mv.positionLabel}</span>{' '}
                      <span className="tabular-nums text-[#22C55E]">GER {mv.overall}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#8E9691]">
                      {mv.fromClub} → <span className="text-[#E5E9E7]">{mv.toClub}</span>
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-[#22C55E]">{mv.feeLabel}</p>
                    <p className="text-[10px] text-[#8E9691]">{mv.dateLabel}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : transferNews.length > 0 ? (
            <div className="divide-y divide-white/[0.07] rounded border border-white/10 bg-[#101311]">
              {transferNews.slice(0, 8).map((item) => (
                <div key={item.id} className="px-4 py-3">
                  <p className="font-bold text-white">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#9EA6A1]">{item.body}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded border border-white/10 bg-[#101311] px-4 py-8 text-center text-[#8E9691]">
              Nenhuma movimentação registrada nesta temporada ainda. Avance os dias do calendário para acompanhar o mercado global.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
