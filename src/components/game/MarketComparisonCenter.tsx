import React, { useMemo, useState } from 'react';
import { StarCrestIcon } from './PranchetaIcons';
import { formatCurrencyShortBRL } from '../../game/simulationLoop';
import {
  projectMarketRows,
  type MarketModality,
  type MarketTableRow,
} from '../../game/tableProjections';
import { getTransferWindowStatus } from '../../game/marketDealsEngine';
import type { Club, GameState, Player, PlayerPosition } from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';
import { useResponsiveTable } from '../../hooks/useResponsiveTable';
import { filterRowsWithPredicates } from '../../hooks/useTableFiltering';
import { useTablePreferences } from '../../hooks/useTablePreferences';
import { useTableSorting, type SortValue } from '../../hooks/useTableSorting';
import { DataTable, type DataTableColumn } from '../data/DataTable';
import { FilterChip } from '../data/FilterChip';
import { TablePreviewDock } from '../data/TablePreviewDock';
import { TableToolbar } from '../data/TableToolbar';

export interface MarketComparisonCenterProps {
  state: GameState;
  userClub: Club;
  onNegotiate: (clubId: string, player: Player) => void;
  onSignFreeAgent: (playerId: string) => void;
  onSignBosman?: (fromClubId: string, playerId: string, weeklyWage?: number) => string;
  onToggleShortlist?: (playerId: string) => void;
  onBuyDirect?: (fromClubId: string, playerId: string) => void;
}

const DEFAULT_VISIBLE_MARKET_COLS = [
  'name',
  'position',
  'age',
  'club',
  'overall',
  'potential',
  'estimatedPrice',
  'expectedWage',
  'contractYears',
  'modality',
  'projectFit',
  'tacticalFit',
  'actions',
];

const ALL_POSITIONS: PlayerPosition[] = [
  'GK',
  'CB',
  'LB',
  'RB',
  'DM',
  'CM',
  'AM',
  'LW',
  'RW',
  'ST',
];

export function MarketComparisonCenter({
  state,
  userClub,
  onNegotiate,
  onSignFreeAgent,
  onSignBosman,
  onToggleShortlist,
}: MarketComparisonCenterProps) {
  const responsive = useResponsiveTable();
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<PlayerPosition | 'ALL'>('ALL');
  const [maxAge, setMaxAge] = useState<number>(0);
  const [minOvr, setMinOvr] = useState<number>(0);
  const [minPot, setMinPot] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [maxWage, setMaxWage] = useState<number>(0);
  const [modalityFilter, setModalityFilter] = useState<MarketModality | 'ALL'>('ALL');
  const [nationalityFilter, setNationalityFilter] = useState<string>('ALL');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [expiringOnly, setExpiringOnly] = useState<boolean>(false);
  const [formationFitOnly, setFormationFitOnly] = useState<boolean>(false);
  const [shortlistOnly, setShortlistOnly] = useState<boolean>(false);

  const [previewId, setPreviewId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const marketOpen = getTransferWindowStatus(state.currentDay).isOpen;

  const { visibleColumnIds, densityMode, toggleColumn, setDensityMode, resetPreferences } =
    useTablePreferences(
      'market-comparison-center',
      DEFAULT_VISIBLE_MARKET_COLS,
      responsive.isLandscapeMobile ? 'essencial' : 'completo'
    );

  const allRows = useMemo(() => projectMarketRows(state, userClub), [state, userClub]);

  const nationalities = useMemo(
    () => Array.from(new Set(allRows.map((r) => r.nationality))).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [allRows]
  );
  const leagues = useMemo(
    () => Array.from(new Set(allRows.map((r) => r.leagueName))).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [allRows]
  );

  const filteredRows = useMemo(
    () =>
      filterRowsWithPredicates(
        allRows,
        search,
        (r) => `${r.player.name} ${r.clubName} ${r.clubShortName} ${r.positionLabel} ${r.nationality} ${r.leagueName}`,
        [
          (r) => posFilter === 'ALL' || r.position === posFilter,
          (r) => maxAge === 0 || r.age <= maxAge,
          (r) => minOvr === 0 || r.overall >= minOvr,
          (r) => minPot === 0 || r.potential >= minPot,
          (r) => maxPrice === 0 || r.estimatedPrice <= maxPrice,
          (r) => maxWage === 0 || r.expectedWeeklyWage <= maxWage,
          (r) => modalityFilter === 'ALL' || r.modality === modalityFilter,
          (r) => nationalityFilter === 'ALL' || r.nationality === nationalityFilter,
          (r) => leagueFilter === 'ALL' || r.leagueName === leagueFilter,
          (r) => !expiringOnly || (r.contractYears !== null && r.contractYears <= 1),
          (r) => !formationFitOnly || r.tacticalFitPct >= 78,
          (r) => !shortlistOnly || r.isShortlisted,
        ]
      ),
    [
      allRows,
      search,
      posFilter,
      maxAge,
      minOvr,
      minPot,
      maxPrice,
      maxWage,
      modalityFilter,
      nationalityFilter,
      leagueFilter,
      expiringOnly,
      formationFitOnly,
      shortlistOnly,
    ]
  );

  const sortAccessors = useMemo<Record<string, (r: MarketTableRow) => SortValue>>(
    () => ({
      name: (r) => r.player.name,
      position: (r) => r.positionLabel,
      age: (r) => r.age,
      club: (r) => r.clubShortName,
      overall: (r) => r.overall,
      potential: (r) => r.potential,
      estimatedPrice: (r) => r.estimatedPrice,
      expectedWage: (r) => r.expectedWeeklyWage,
      contractYears: (r) => r.contractYears,
      availability: (r) => r.availabilityLabel,
      interest: (r) => r.interestInClubPct,
      adaptation: (r) => r.estimatedAdaptationPct,
      tacticalFit: (r) => r.tacticalFitPct,
      scoutRating: (r) => r.scoutRating,
      injuryRisk: (r) => r.injuryRiskLabel,
      negotiationStatus: (r) => r.negotiationStatus,
      releaseClause: (r) => r.releaseClauseAmount,
      modality: (r) => r.modalityLabel,
      projectFit: (r) => r.projectFitPct,
    }),
    []
  );

  const { sort, toggleSort, sortedRows } = useTableSorting(filteredRows, sortAccessors, {
    columnId: 'projectFit',
    direction: 'desc',
  });

  // Cap rendered rows to top 120 after sorting so large multi-division pools remain instant
  const displayRows = useMemo(() => sortedRows.slice(0, 120), [sortedRows]);
  const previewRow = useMemo(
    () => allRows.find((r) => r.id === previewId) ?? null,
    [allRows, previewId]
  );

  const activeFilterCount =
    (posFilter !== 'ALL' ? 1 : 0) +
    (maxAge > 0 ? 1 : 0) +
    (minOvr > 0 ? 1 : 0) +
    (minPot > 0 ? 1 : 0) +
    (maxPrice > 0 ? 1 : 0) +
    (maxWage > 0 ? 1 : 0) +
    (modalityFilter !== 'ALL' ? 1 : 0) +
    (nationalityFilter !== 'ALL' ? 1 : 0) +
    (leagueFilter !== 'ALL' ? 1 : 0) +
    (expiringOnly ? 1 : 0) +
    (formationFitOnly ? 1 : 0) +
    (shortlistOnly ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setPosFilter('ALL');
    setMaxAge(0);
    setMinOvr(0);
    setMinPot(0);
    setMaxPrice(0);
    setMaxWage(0);
    setModalityFilter('ALL');
    setNationalityFilter('ALL');
    setLeagueFilter('ALL');
    setExpiringOnly(false);
    setFormationFitOnly(false);
    setShortlistOnly(false);
  };

  const columns = useMemo<DataTableColumn<MarketTableRow>[]>(
    () => [
      {
        id: 'name',
        label: 'Jogador',
        sticky: true,
        essential: true,
        defaultSortDir: 'asc',
        minWidthClass: 'min-w-[165px]',
        render: (r) => (
          <div className="flex items-center gap-1.5">
            {onToggleShortlist && (
              <button
                type="button"
                aria-label={r.isShortlisted ? 'Remover dos observados' : 'Adicionar aos observados'}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleShortlist(r.id);
                }}
                className="p-0.5 text-[#9EB2C9] hover:text-[#FFC53D]"
              >
                <StarCrestIcon
                  filled={r.isShortlisted}
                  className={`h-3.5 w-3.5 ${r.isShortlisted ? 'text-[#FFC53D]' : ''}`}
                  aria-hidden="true"
                />
              </button>
            )}
            <div className="min-w-0">
              <div className="truncate font-semibold text-white">{r.player.name}</div>
              <div className="truncate text-[10px] text-[#8FA4BE]">{r.nationality}</div>
            </div>
          </div>
        ),
      },
      {
        id: 'position',
        label: 'Pos',
        essential: true,
        align: 'center',
        defaultSortDir: 'asc',
        render: (r) => <span className="font-bold tabular-nums text-[#6CC4F5]">{r.positionLabel}</span>,
      },
      {
        id: 'age',
        label: 'Idade',
        shortLabel: 'Id',
        essential: true,
        align: 'right',
        defaultSortDir: 'asc',
        render: (r) => <span>{r.age}</span>,
      },
      {
        id: 'club',
        label: 'Clube',
        essential: true,
        defaultSortDir: 'asc',
        render: (r) => (
          <span className={r.clubId ? 'text-[#D6E2F0]' : 'font-bold text-[#36D399]'}>
            {r.clubShortName}
          </span>
        ),
      },
      {
        id: 'overall',
        label: 'OVR',
        essential: true,
        align: 'right',
        render: (r) => <span className="font-bold tabular-nums text-white">{r.overall}</span>,
      },
      {
        id: 'potential',
        label: 'POT',
        essential: true,
        align: 'right',
        render: (r) => <span className="tabular-nums text-[#36D399]">{r.potential}</span>,
      },
      {
        id: 'estimatedPrice',
        label: 'Valor Est.',
        essential: true,
        align: 'right',
        defaultSortDir: 'asc',
        render: (r) => (
          <span className={r.modality === 'livre' || r.modality === 'pre_contrato' ? 'text-[#36D399] font-semibold' : ''}>
            {r.modality === 'pre_contrato' ? 'R$ 0 (Pré-contrato)' : formatCurrencyShortBRL(r.estimatedPrice)}
          </span>
        ),
      },
      {
        id: 'expectedWage',
        label: 'Salário Esp.',
        essential: false,
        align: 'right',
        defaultSortDir: 'asc',
        render: (r) => <span>{formatCurrencyShortBRL(r.expectedWeeklyWage)}/s</span>,
      },
      {
        id: 'contractYears',
        label: 'Contrato',
        essential: false,
        align: 'right',
        defaultSortDir: 'asc',
        render: (r) => (
          <span className={r.contractYears === 1 ? 'font-bold text-[#FFC53D]' : 'text-[#C6D4E5]'}>
            {r.contractYears === 0 ? 'Livre' : `${r.contractYears}a`}
          </span>
        ),
      },
      {
        id: 'availability',
        label: 'Disponib.',
        essential: false,
        render: (r) => <span className="text-[#C6D4E5]">{r.availabilityLabel}</span>,
      },
      {
        id: 'interest',
        label: 'Interesse',
        essential: false,
        align: 'right',
        render: (r) => (
          <span className={r.interestInClubPct >= 70 ? 'text-[#36D399]' : r.interestInClubPct < 45 ? 'text-[#F87171]' : 'text-[#FFC53D]'}>
            {r.interestInClubPct}%
          </span>
        ),
      },
      {
        id: 'adaptation',
        label: 'Adaptação',
        essential: false,
        align: 'right',
        render: (r) => <span>{r.estimatedAdaptationPct}%</span>,
      },
      {
        id: 'tacticalFit',
        label: 'Encaixe Tát.',
        essential: false,
        align: 'right',
        render: (r) => <span>{r.tacticalFitPct}%</span>,
      },
      {
        id: 'scoutRating',
        label: 'Olheiro',
        essential: false,
        align: 'right',
        render: (r) => (
          <span className="text-[#9EB2C9]">
            {r.scoutRating !== null ? `${r.scoutRating}%` : 'N/D'}
          </span>
        ),
      },
      {
        id: 'injuryRisk',
        label: 'Risco DM',
        essential: false,
        render: (r) => (
          <span
            className={
              r.injuryRiskLabel === 'Alto'
                ? 'text-[#F87171]'
                : r.injuryRiskLabel === 'Médio'
                  ? 'text-[#FFC53D]'
                  : 'text-[#36D399]'
            }
          >
            {r.injuryRiskLabel}
          </span>
        ),
      },
      {
        id: 'negotiationStatus',
        label: 'Situação',
        essential: false,
        render: (r) => <span className="text-[#9EB2C9]">{r.negotiationStatus}</span>,
      },
      {
        id: 'releaseClause',
        label: 'Multa',
        essential: false,
        align: 'right',
        render: (r) => (
          <span className="text-[#9EB2C9]">
            {r.releaseClauseAmount ? formatCurrencyShortBRL(r.releaseClauseAmount) : 'N/D'}
          </span>
        ),
      },
      {
        id: 'modality',
        label: 'Modalidade',
        essential: true,
        render: (r) => (
          <span
            className={`text-[11px] font-bold ${
              r.modality === 'livre' || r.modality === 'pre_contrato'
                ? 'text-[#36D399]'
                : r.modality === 'emprestimo'
                  ? 'text-[#6CC4F5]'
                  : 'text-[#FFC53D]'
            }`}
          >
            {r.modalityLabel}
          </span>
        ),
      },
      {
        id: 'projectFit',
        label: 'Compat. Projeto',
        shortLabel: 'Proj',
        essential: true,
        align: 'right',
        headerTitle: 'Compatibilidade calculada com o projeto esportivo e financeiro do clube',
        render: (r) => (
          <span
            title={r.projectFitFactors
              .map((f) => `${f.label} (${f.delta >= 0 ? `+${f.delta}` : f.delta}): ${f.detail}`)
              .join('\n')}
            className={`font-bold tabular-nums underline decoration-dotted underline-offset-2 ${
              r.projectFitPct >= 76
                ? 'text-[#36D399]'
                : r.projectFitPct >= 58
                  ? 'text-[#FFC53D]'
                  : 'text-[#F87171]'
            }`}
          >
            {r.projectFitPct}%
          </span>
        ),
      },
      {
        id: 'actions',
        label: 'Ação',
        essential: true,
        sortable: false,
        align: 'right',
        render: (r) => (
          <div className="inline-flex items-center gap-1">
            {r.modality === 'livre' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSignFreeAgent(r.id);
                }}
                className="min-h-[30px] rounded bg-[#1D6F52] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#238563]"
              >
                Contratar
              </button>
            ) : r.canBosman && onSignBosman && r.clubId ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFeedback(onSignBosman(r.clubId!, r.id, r.expectedWeeklyWage));
                }}
                className="min-h-[30px] rounded bg-[#1D6F52] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#238563]"
              >
                Pré-Contrato
              </button>
            ) : r.clubId ? (
              <button
                type="button"
                disabled={!marketOpen}
                title={!marketOpen ? 'Janela de transferências fechada' : undefined}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!marketOpen) return;
                  onNegotiate(r.clubId!, r.player);
                }}
                className="min-h-[30px] rounded bg-[#D97706] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#F59E0B] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Negociar
              </button>
            ) : null}
          </div>
        ),
      },
    ],
    [marketOpen, onNegotiate, onSignBosman, onSignFreeAgent, onToggleShortlist]
  );

  const columnOptions = useMemo(
    () =>
      columns.map((c) => ({
        id: c.id,
        label: c.label,
        locked: Boolean(c.sticky || c.id === 'actions'),
      })),
    [columns]
  );

  return (
    <section
      aria-label="Central de Comparação do Mercado"
      className="stadium-panel space-y-3 p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wide text-[#6CC4F5] sm:text-base">
            Central de Comparação do Mercado · Projeto {userClub.shortName}
          </h3>
          <p className="text-xs text-[#9EB2C9]">
            Compare alvos com índice explicado de Compatibilidade com o Projeto antes de abrir negociação
          </p>
        </div>
        <span className="text-[11px] text-[#9EB2C9] tabular-nums">
          Caixa: <strong className="text-[#36D399]">{formatCurrencyShortBRL(userClub.budget)}</strong>
        </span>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-md border border-[#36D399]/35 bg-[#0D2B22] px-3 py-2 text-xs text-[#A7F3D0]"
        >
          {feedback}
        </div>
      )}

      <TableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar atleta, clube, liga ou país..."
        totalCount={allRows.length}
        filteredCount={sortedRows.length}
        densityMode={densityMode}
        onDensityChange={setDensityMode}
        columnOptions={columnOptions}
        visibleColumnIds={visibleColumnIds}
        onToggleColumn={toggleColumn}
        onResetColumns={resetPreferences}
        activeFilterCount={activeFilterCount}
        onResetFilters={resetFilters}
      >
        <select
          aria-label="Filtrar mercado por posição"
          value={posFilter}
          onChange={(e) => setPosFilter(e.target.value as PlayerPosition | 'ALL')}
          className="min-h-[34px] rounded-md border border-white/15 bg-[#07111F] px-2 text-[11px] text-white"
        >
          <option value="ALL">Posição: Todas</option>
          {ALL_POSITIONS.map((pos) => (
            <option key={pos} value={pos}>
              {POSITION_LABEL_PT[pos]}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar mercado por modalidade"
          value={modalityFilter}
          onChange={(e) => setModalityFilter(e.target.value as MarketModality | 'ALL')}
          className="min-h-[34px] rounded-md border border-white/15 bg-[#07111F] px-2 text-[11px] text-white"
        >
          <option value="ALL">Modalidade: Todas</option>
          <option value="compra">Compra</option>
          <option value="livre">Agente Livre</option>
          <option value="emprestimo">Empréstimo</option>
          <option value="pre_contrato">Pré-Contrato</option>
        </select>

        <select
          aria-label="Filtrar mercado por idade máxima"
          value={maxAge}
          onChange={(e) => setMaxAge(Number(e.target.value))}
          className="min-h-[34px] rounded-md border border-white/15 bg-[#07111F] px-2 text-[11px] text-white"
        >
          <option value={0}>Idade: Todas</option>
          <option value={21}>Sub-21</option>
          <option value={24}>Até 24a</option>
          <option value={28}>Até 28a</option>
        </select>

        <select
          aria-label="Filtrar mercado por OVR mínimo"
          value={minOvr}
          onChange={(e) => setMinOvr(Number(e.target.value))}
          className="min-h-[34px] rounded-md border border-white/15 bg-[#07111F] px-2 text-[11px] text-white"
        >
          <option value={0}>OVR: Todos</option>
          <option value={68}>OVR 68+</option>
          <option value={74}>OVR 74+</option>
          <option value={78}>OVR 78+</option>
        </select>

        <select
          aria-label="Filtrar mercado por potencial mínimo"
          value={minPot}
          onChange={(e) => setMinPot(Number(e.target.value))}
          className="min-h-[34px] rounded-md border border-white/15 bg-[#07111F] px-2 text-[11px] text-white"
        >
          <option value={0}>POT: Todos</option>
          <option value={76}>POT 76+</option>
          <option value={82}>POT 82+</option>
        </select>

        <select
          aria-label="Filtrar mercado por valor máximo"
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="min-h-[34px] rounded-md border border-white/15 bg-[#07111F] px-2 text-[11px] text-white"
        >
          <option value={0}>Valor máx.: Todos</option>
          <option value={1_000_000}>Até R$ 1M</option>
          <option value={3_000_000}>Até R$ 3M</option>
          <option value={8_000_000}>Até R$ 8M</option>
          <option value={Math.max(500_000, userClub.budget)}>Cabe no meu caixa</option>
        </select>

        <select
          aria-label="Filtrar mercado por salário máximo"
          value={maxWage}
          onChange={(e) => setMaxWage(Number(e.target.value))}
          className="min-h-[34px] rounded-md border border-white/15 bg-[#07111F] px-2 text-[11px] text-white"
        >
          <option value={0}>Salário máx.: Todos</option>
          <option value={25_000}>Até R$ 25k/s</option>
          <option value={50_000}>Até R$ 50k/s</option>
        </select>

        <select
          aria-label="Filtrar mercado por nacionalidade"
          value={nationalityFilter}
          onChange={(e) => setNationalityFilter(e.target.value)}
          className="min-h-[34px] rounded-md border border-white/15 bg-[#07111F] px-2 text-[11px] text-white"
        >
          <option value="ALL">País: Todos</option>
          {nationalities.map((nat) => (
            <option key={nat} value={nat}>
              {nat}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar mercado por liga"
          value={leagueFilter}
          onChange={(e) => setLeagueFilter(e.target.value)}
          className="min-h-[34px] rounded-md border border-white/15 bg-[#07111F] px-2 text-[11px] text-white"
        >
          <option value="ALL">Liga: Todas</option>
          {leagues.map((lg) => (
            <option key={lg} value={lg}>
              {lg}
            </option>
          ))}
        </select>

        <FilterChip
          label="Contrato expirando"
          active={expiringOnly}
          tone="warning"
          onClick={() => setExpiringOnly((v) => !v)}
        />
        <FilterChip
          label={`Encaixe no ${userClub.formation}`}
          active={formationFitOnly}
          tone="success"
          onClick={() => setFormationFitOnly((v) => !v)}
        />
        <FilterChip
          label="Observados"
          active={shortlistOnly}
          tone="info"
          onClick={() => setShortlistOnly((v) => !v)}
        />
      </TableToolbar>

      <div className={previewRow ? 'grid grid-cols-1 gap-3 xl:grid-cols-12' : ''}>
        <div className={previewRow ? 'xl:col-span-8 min-w-0' : ''}>
          <DataTable
            ariaLabel="Tabela comparativa do mercado de transferências"
            rows={displayRows}
            columns={columns}
            getRowId={(r) => r.id}
            visibleColumnIds={visibleColumnIds}
            densityMode={densityMode}
            sort={sort}
            onToggleSort={toggleSort}
            selectedRowId={previewId}
            onSelectRow={(r) => setPreviewId((prev) => (prev === r.id ? null : r.id))}
            compact={responsive.isLandscapeMobile}
            maxHeightClass="max-h-[480px]"
            emptyTitle="Nenhum jogador encontrado no mercado"
            emptyDescription="Ajuste os filtros de preço, idade, modalidade ou posição para ampliar a busca."
            emptyActionLabel="Limpar filtros"
            onEmptyAction={resetFilters}
          />
        </div>

        {previewRow && (
          <div className="xl:col-span-4">
            <TablePreviewDock
              title={previewRow.player.name}
              subtitle={`${previewRow.positionLabel} · ${previewRow.age}a · ${previewRow.clubName} · OVR ${previewRow.overall} / POT ${previewRow.potential}`}
              open
              onClose={() => setPreviewId(null)}
              footer={
                <div className="flex flex-wrap gap-2">
                  {previewRow.modality === 'livre' ? (
                    <button
                      type="button"
                      onClick={() => onSignFreeAgent(previewRow.id)}
                      className="flex-1 min-h-[38px] rounded-md bg-[#1D6F52] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#238563]"
                    >
                      Contratar Livre ({formatCurrencyShortBRL(previewRow.estimatedPrice)})
                    </button>
                  ) : (
                    <>
                      {previewRow.clubId && (
                        <button
                          type="button"
                          onClick={() => onNegotiate(previewRow.clubId!, previewRow.player)}
                          className="flex-1 min-h-[38px] rounded-md bg-[#2E7CF6] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#3B88FF]"
                        >
                          Abrir Negociação
                        </button>
                      )}
                      {previewRow.canBosman && onSignBosman && previewRow.clubId && (
                        <button
                          type="button"
                          onClick={() =>
                            setFeedback(
                              onSignBosman(
                                previewRow.clubId!,
                                previewRow.id,
                                previewRow.expectedWeeklyWage
                              )
                            )
                          }
                          className="min-h-[38px] rounded-md bg-[#1D6F52] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#238563]"
                        >
                          Pré-Contrato (R$ 0)
                        </button>
                      )}
                    </>
                  )}
                </div>
              }
            >
              <div className="flex items-baseline justify-between border-b border-white/10 pb-2">
                <span className="text-[#9EB2C9]">Compatibilidade com o Projeto</span>
                <span
                  className={`text-base font-bold tabular-nums ${
                    previewRow.projectFitPct >= 76
                      ? 'text-[#36D399]'
                      : previewRow.projectFitPct >= 58
                        ? 'text-[#FFC53D]'
                        : 'text-[#F87171]'
                  }`}
                >
                  {previewRow.projectFitPct}%
                </span>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wide text-[#6CC4F5]">
                  Fatores Explicados do Cálculo
                </div>
                {previewRow.projectFitFactors.map((f) => (
                  <div
                    key={f.label}
                    className="rounded border border-white/10 bg-[#07111F] px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{f.label}</span>
                      <span
                        className={`font-bold tabular-nums ${
                          f.delta > 0
                            ? 'text-[#36D399]'
                            : f.delta < 0
                              ? 'text-[#F87171]'
                              : 'text-[#9EB2C9]'
                        }`}
                      >
                        {f.delta > 0 ? `+${f.delta}` : f.delta}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#9EB2C9]">{f.detail}</p>
                  </div>
                ))}
              </div>
            </TablePreviewDock>
          </div>
        )}
      </div>
    </section>
  );
}
