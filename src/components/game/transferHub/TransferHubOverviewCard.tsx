import { ClubCrest } from '../ClubCrest';
import { CountryFlagBadge } from '../squadHub/CountryFlagBadge';
import {
  formatCurrencyM,
  formatWageK,
  getOverallBandTextClass,
  getSummaryBoxClass,
  type HubTraitItem,
  type TransferHubEntry,
} from './transferHubAdapter';

interface TransferHubOverviewCardProps {
  entry: TransferHubEntry;
  pageIndex: number;
  onChangePage: (next: number) => void;
}

const PAGE_LABELS = [
  'VISÃO GERAL',
  'DETALHES TÉCNICOS',
  'CONTRATO E MERCADO',
  'OLHEIRO E TEMPORADA',
];

function RatingStars({ count, label }: { count: number; label: string }) {
  return (
    <div>
      <p className="text-[11px] font-medium text-[#9EA6A1]">{label}</p>
      <div className="mt-1 flex items-center gap-0.5" aria-label={`${label}: ${count} de 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <svg
            key={i}
            viewBox="0 0 16 16"
            className={`h-3.5 w-3.5 ${i <= count ? 'text-[#FACC15]' : 'text-white/20'}`}
            fill={i <= count ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.4"
            aria-hidden="true"
          >
            <path d="M8 1.6l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.4 4.2 13.4l.7-4.3-3.1-3 4.3-.6L8 1.6z" />
          </svg>
        ))}
      </div>
    </div>
  );
}

function TraitGlyph({ icon }: { icon: HubTraitItem['icon'] }) {
  const cls = 'h-4 w-4 text-white';
  switch (icon) {
    case 'zap':
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 1.5L3.5 9H8l-1 5.5L12.5 7H8l1-5.5z" />
        </svg>
      );
    case 'target':
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="8" cy="8" r="5.8" />
          <circle cx="8" cy="8" r="3" />
          <circle cx="8" cy="8" r="0.9" fill="currentColor" />
        </svg>
      );
    case 'crosshair':
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <circle cx="8" cy="8" r="4.8" />
          <path d="M8 1.5v2.5M8 12v2.5M1.5 8H4M12 8h2.5" />
        </svg>
      );
    case 'flame':
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8.5 1.8c.5 2.5-1.5 3.6-1.5 5.6 0 1 .7 1.8 1.7 1.8 1.2 0 1.9-1.1 1.7-2.6 1.7 1.2 2.6 2.8 2.6 4.6a5 5 0 11-10 0c0-2.6 1.7-4.8 3.6-6.2.1 1 .7 1.7 1.4 1.9" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 1.8l5 2v3.8c0 3.3-2.1 5.6-5 6.6-2.9-1-5-3.3-5-6.6V3.8l5-2z" />
        </svg>
      );
    case 'sparkles':
    default:
      return (
        <svg viewBox="0 0 16 16" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 2l1.2 3.6L12.8 7 9.2 8.2 8 11.8 6.8 8.2 3.2 7l3.6-1.4L8 2z" />
        </svg>
      );
  }
}

export function TransferHubOverviewCard({
  entry,
  pageIndex,
  onChangePage,
}: TransferHubOverviewCardProps) {
  const summaryItems = [
    { label: 'Cap. atlética', value: entry.summary.capAtletica },
    { label: 'Hab. técnica', value: entry.summary.habTecnica },
    { label: 'Finalizações', value: entry.summary.finalizacoes },
    { label: 'Passes', value: entry.summary.passes },
    { label: 'Defesa', value: entry.summary.defesa },
    { label: 'Mentalidade', value: entry.summary.mentalidade },
  ];

  const detailedItems = [
    { label: 'Velocidade', value: entry.detailed.velocidade },
    { label: 'Aceleração', value: entry.detailed.aceleracao },
    { label: 'Drible', value: entry.detailed.drible },
    { label: 'Controle de bola', value: entry.detailed.controleBola },
    { label: 'Finalização', value: entry.detailed.finalizacao },
    { label: 'Passe curto', value: entry.detailed.passeCurto },
    { label: 'Visão de jogo', value: entry.detailed.visao },
    { label: 'Desarme', value: entry.detailed.desarme },
    { label: 'Resistência', value: entry.detailed.resistencia },
    { label: 'Compostura', value: entry.detailed.compostura },
  ];

  const hexSlots = [0, 1, 2, 3, 4, 5];

  return (
    <section
      aria-label="Visão Geral do Jogador"
      className="fifa-chamfer-panel flex min-h-[510px] max-h-[600px] flex-col overflow-hidden border border-white/[0.14] bg-gradient-to-b from-[#1B1F1D]/96 via-[#161917]/96 to-[#111412]/98 shadow-[0_16px_50px_rgba(0,0,0,0.68)]"
    >
      {/* Faixa superior clara chanfrada FIFA 19 */}
      <div className="border-b border-white/15 bg-[#F1F5F9] px-4 py-1.5 pr-8 text-[#0F172A]">
        <span className="font-display text-sm font-extrabold tracking-[0.08em]">
          {PAGE_LABELS[pageIndex]}
        </span>
      </div>

      {/* Cabeçalho de Identidade */}
      <div className="border-b border-white/[0.1] bg-gradient-to-r from-[#1E2220] to-[#171A18] px-5 pt-3.5 pb-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {entry.firstName && (
              <p className="text-sm font-medium leading-none text-[#B5BCB8]">
                {entry.firstName}
              </p>
            )}
            <h2 className="mt-0.5 truncate font-display text-4xl leading-[0.95] font-extrabold tracking-tight text-white">
              {entry.lastName}
            </h2>
          </div>

          <div className="shrink-0 text-right">
            <span className="block font-display text-xs font-bold tracking-wider text-[#9EA6A1]">
              GER
            </span>
            <span
              className={`font-display text-5xl leading-[0.85] font-extrabold tabular-nums ${getOverallBandTextClass(
                entry.overall,
                true
              )}`}
            >
              {entry.overall}
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2.5">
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
          <div className="min-w-0 text-xs">
            <p className="truncate font-semibold text-white">{entry.clubName}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#C4CBC7]">
              <span
                className="inline-block h-2 w-2 rounded-full bg-[#DC2626]"
                aria-hidden="true"
              />
              <span className="font-bold text-white">
                {[entry.positionLabel, ...entry.secondaryPositionLabels].join('/')}
              </span>
              <span className="text-white/25">|</span>
              <span className="tabular-nums">Idade: {entry.age}</span>
              <span className="text-white/25">|</span>
              <span className="inline-flex items-center gap-1.5">
                <CountryFlagBadge
                  code={entry.countryCode}
                  label={entry.nationality}
                  className="h-3 w-4.5 shrink-0 rounded-[1px] ring-1 ring-white/20"
                />
                <span>{entry.nationality}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Corpo Paginado (4 Páginas) */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {pageIndex === 0 && (
          <div className="space-y-4">
            {/* Grade Bio 3 Colunas */}
            <div className="grid grid-cols-3 gap-2.5 border-b border-white/[0.1] pb-3.5">
              <div className="space-y-2.5">
                <RatingStars count={entry.skillMoves} label="Fintas" />
                <RatingStars count={entry.weakFoot} label="Perna ruim" />
              </div>

              <div className="space-y-2.5">
                <div>
                  <p className="text-[11px] font-medium text-[#9EA6A1]">Altura e peso</p>
                  <p className="mt-0.5 text-xs font-bold tabular-nums text-white">
                    {entry.heightCm} cm/{entry.weightKg} kg
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#9EA6A1]">Perna boa</p>
                  <p className="mt-0.5 text-xs font-bold text-white">{entry.preferredFootPt}</p>
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <p className="text-[11px] font-medium text-[#9EA6A1]">Dedicação no ataque</p>
                  <p className="mt-0.5 text-xs font-bold text-white">{entry.attackWorkRate}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#9EA6A1]">Dedicação na defesa</p>
                  <p className="mt-0.5 text-xs font-bold text-white">{entry.defenseWorkRate}</p>
                </div>
              </div>
            </div>

            {/* Resumo (6 caixas) + Características Hexagonais */}
            <div className="grid grid-cols-12 gap-4">
              <div className="col-span-7">
                <p className="mb-2 text-xs font-semibold text-[#B5BCB8]">Resumo</p>
                <div className="space-y-1.5">
                  {summaryItems.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate font-medium text-white/95">{item.label}</span>
                      <span
                        className={`inline-flex w-8 justify-center rounded-[2px] py-0.5 text-[11px] font-extrabold tabular-nums ${getSummaryBoxClass(
                          item.value
                        )}`}
                      >
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="col-span-5">
                <div className="mb-2 flex items-center gap-1.5">
                  <p className="text-xs font-semibold text-[#B5BCB8]">Características</p>
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-[2px] bg-[#F1F5F9] text-[10px] font-extrabold tabular-nums text-[#0F172A]">
                    {entry.traits.length}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {hexSlots.map((slot) => {
                    const trait = entry.traits[slot];
                    return (
                      <div
                        key={slot}
                        title={trait ? `${trait.label}: ${trait.shortDesc}` : 'Slot vazio'}
                        className="relative flex h-11 w-10 items-center justify-center"
                      >
                        <svg viewBox="0 0 40 44" className="h-full w-full" aria-hidden="true">
                          <polygon
                            points="20,2 38,12 38,32 20,42 2,32 2,12"
                            fill={trait ? 'rgba(192,57,43,0.34)' : 'rgba(255,255,255,0.06)'}
                            stroke={trait ? '#FCA5A5' : 'rgba(255,255,255,0.14)'}
                            strokeWidth={trait ? '1.6' : '1'}
                          />
                        </svg>
                        {trait && (
                          <div className="pointer-events-none absolute flex items-center justify-center">
                            <TraitGlyph icon={trait.icon} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {entry.traits.length > 0 && (
                  <div className="mt-2 space-y-0.5 text-[10px] leading-snug text-[#C4CBC7]">
                    <p className="font-bold text-white">
                      {entry.traits.map((t) => t.label).join(' · ')}
                    </p>
                    <p className="text-[#9EA6A1]">{entry.traits[0].shortDesc}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {pageIndex === 1 && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            {detailedItems.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between border-b border-white/[0.07] py-1.5"
              >
                <span className="truncate text-[#E5E9E7]">{item.label}</span>
                <span
                  className={`inline-flex w-8 justify-center rounded-[2px] py-0.5 text-[11px] font-extrabold tabular-nums ${getSummaryBoxClass(
                    item.value
                  )}`}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {pageIndex === 2 && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 border-b border-white/[0.1] pb-3">
              <div>
                <p className="text-[11px] text-[#9EA6A1]">Valor de Mercado</p>
                <p className="font-display text-2xl font-extrabold tabular-nums text-[#22C55E]">
                  {formatCurrencyM(entry.marketValueM)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#9EA6A1]">Salário Atual</p>
                <p className="font-display text-2xl font-extrabold tabular-nums text-white">
                  {formatWageK(entry.wageK)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-[#9EA6A1]">Situação</span>
                <span className="font-bold text-[#FDE047]">{entry.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9EA6A1]">Potencial (POT)</span>
                <span className="font-bold tabular-nums text-[#6EE7B7]">{entry.potential}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9EA6A1]">Pedida Estimada</span>
                <span className="font-bold tabular-nums text-white">
                  {entry.isFreeAgent ? 'Sem taxa (Livre)' : formatCurrencyM(entry.askingPriceM)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9EA6A1]">Contrato</span>
                <span className="font-semibold tabular-nums text-white">
                  {entry.isFreeAgent
                    ? 'Sem vínculo'
                    : `${entry.contractYearsLeft} ano(s) (até ${entry.contractUntil})`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9EA6A1]">Multa Rescisória</span>
                <span className="font-semibold tabular-nums text-white">
                  {entry.releaseClauseM ? formatCurrencyM(entry.releaseClauseM) : 'Não informada'}
                </span>
              </div>
            </div>
          </div>
        )}

        {pageIndex === 3 && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-4 gap-2 border-b border-white/[0.1] pb-3 text-center">
              <div>
                <p className="text-[10px] text-[#9EA6A1]">Jogos</p>
                <p className="font-display text-2xl font-extrabold tabular-nums text-white">
                  {entry.seasonApps}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#9EA6A1]">Gols</p>
                <p className="font-display text-2xl font-extrabold tabular-nums text-[#FACC15]">
                  {entry.seasonGoals}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#9EA6A1]">Assist.</p>
                <p className="font-display text-2xl font-extrabold tabular-nums text-[#38BDF8]">
                  {entry.seasonAssists}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#9EA6A1]">Nota</p>
                <p className="font-display text-2xl font-extrabold tabular-nums text-[#22C55E]">
                  {entry.seasonApps > 0 ? entry.seasonRating.toFixed(1) : '—'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[#B5BCB8]">Olheiro: {entry.scoutName}</span>
                <span className="font-extrabold tabular-nums text-[#22C55E]">
                  Encaixe {entry.scoutFitPercent}%
                </span>
              </div>
              <p className="leading-relaxed text-white/95">&ldquo;{entry.scoutNote}&rdquo;</p>
            </div>
          </div>
        )}
      </div>

      {/* Paginação inferior PC: < [1-4] ● ○ ○ ○ > */}
      <div className="flex items-center justify-end gap-2 border-t border-white/[0.09] bg-[#101311] px-4 py-2">
        <button
          type="button"
          onClick={() => onChangePage((pageIndex + 3) % 4)}
          aria-label="Página anterior da Visão Geral"
          className="flex h-6 w-6 items-center justify-center rounded-sm text-[#B5BCB8] hover:bg-white/10 hover:text-white"
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 3.5L5.5 8 10 12.5" />
          </svg>
        </button>

        <kbd
          title="Teclas 1 a 4 no teclado"
          className="rounded-[2px] border border-white/25 bg-[#161917] px-1.5 py-0.5 text-[9px] font-bold tabular-nums text-[#E5E9E7]"
        >
          1-4
        </kbd>

        <div className="flex items-center gap-1.5" role="tablist" aria-label="Páginas do cartão Visão Geral">
          {PAGE_LABELS.map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={idx === pageIndex}
              aria-label={label}
              onClick={() => onChangePage(idx)}
              className={`h-2.5 w-2.5 rounded-full transition-colors ${
                idx === pageIndex
                  ? 'bg-[#DC2626] shadow-[0_0_8px_rgba(220,38,38,0.85)]'
                  : 'bg-white/35 hover:bg-white/70'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => onChangePage((pageIndex + 1) % 4)}
          aria-label="Próxima página da Visão Geral"
          className="flex h-6 w-6 items-center justify-center rounded-sm text-[#B5BCB8] hover:bg-white/10 hover:text-white"
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 3.5L10.5 8 6 12.5" />
          </svg>
        </button>
      </div>
    </section>
  );
}
