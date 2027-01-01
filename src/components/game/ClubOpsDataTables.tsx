import React, { useMemo, useState } from 'react';
import { formatCurrencyShortBRL } from '../../game/simulationLoop';
import {
  projectFinanceSummary,
  projectManagerMarketRows,
  projectScoutingRows,
  projectTrainingFocusMatrix,
  projectTrainingSquadRows,
  type FinanceMonthlyComparisonRow,
  type ManagerMarketTableRow,
  type ScoutStage,
  type ScoutingTableRow,
  type TrainingFocusMatrixRow,
  type TrainingSquadRow,
} from '../../game/tableProjections';
import type {
  Club,
  FinanceEntry,
  GameState,
  TrainingFocus,
} from '../../game/types';
import { formatCareerDate } from '../../game/worldGenerator';
import { useResponsiveTable } from '../../hooks/useResponsiveTable';
import { filterRowsWithPredicates } from '../../hooks/useTableFiltering';
import { useTableSorting, type SortValue } from '../../hooks/useTableSorting';
import { DataTable, type DataTableColumn } from '../data/DataTable';
import { FilterChip } from '../data/FilterChip';
import { TableToolbar } from '../data/TableToolbar';

// ============================================================================
// PRIORIDADE 4: SCOUTING DATA TABLE (Confidence-gated)
// ============================================================================

export function ScoutingDataTable({
  state,
  userClub,
}: {
  state: GameState;
  userClub: Club;
}) {
  const responsive = useResponsiveTable();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<ScoutStage | 'ALL'>('ALL');
  const rows = useMemo(() => projectScoutingRows(state, userClub), [state, userClub]);

  const filtered = useMemo(
    () =>
      filterRowsWithPredicates(
        rows,
        search,
        (r) => `${r.playerName} ${r.regionName} ${r.positionLabel} ${r.recommendation}`,
        [(r) => stageFilter === 'ALL' || r.stage === stageFilter]
      ),
    [rows, search, stageFilter]
  );

  const accessors = useMemo<Record<string, (r: ScoutingTableRow) => SortValue>>(
    () => ({
      playerName: (r) => r.playerName,
      regionName: (r) => r.regionName,
      age: (r) => r.age,
      position: (r) => r.positionLabel,
      overall: (r) => r.overallSort,
      potential: (r) => r.potentialSort,
      confidence: (r) => r.confidencePct,
      stage: (r) =>
        r.stage === 'completo'
          ? 4
          : r.stage === 'parcial'
            ? 3
            : r.stage === 'em_observacao'
              ? 2
              : 1,
      cost: (r) => r.estimatedCost,
      tacticalFit: (r) => r.tacticalFitPct,
      personality: (r) => r.personalitySummary,
      daysRemaining: (r) => r.daysRemaining,
      missionStatus: (r) => r.missionStatus,
      recommendation: (r) => r.recommendation,
    }),
    []
  );
  const { sort, toggleSort, sortedRows } = useTableSorting(filtered, accessors, {
    columnId: 'confidence',
    direction: 'desc',
  });

  const columns = useMemo<DataTableColumn<ScoutingTableRow>[]>(
    () => [
      {
        id: 'playerName',
        label: 'Prospecto',
        sticky: true,
        essential: true,
        defaultSortDir: 'asc',
        render: (r) => (
          <div>
            <div className="font-semibold text-white">{r.playerName}</div>
            <div className="text-[10px] text-[#8FA4BE]">{r.sourceClubName}</div>
          </div>
        ),
      },
      { id: 'regionName', label: 'Região', essential: false, render: (r) => <span>{r.regionName}</span> },
      { id: 'age', label: 'Idade', essential: true, align: 'right', defaultSortDir: 'asc', render: (r) => <span>{r.age}</span> },
      {
        id: 'position',
        label: 'Pos',
        essential: true,
        align: 'center',
        render: (r) => <span className="tabular-nums font-bold text-[#6CC4F5]">{r.positionLabel}</span>,
      },
      { id: 'overall', label: 'GER Atual', essential: true, align: 'right', render: (r) => <span className="tabular-nums font-bold text-white">{r.overallDisplay}</span> },
      {
        id: 'potential',
        label: 'POT Est.',
        essential: true,
        align: 'right',
        headerTitle: 'Quando a confiança é baixa (<70%), o potencial exato permanece mascarado em faixa incerta.',
        render: (r) => (
          <span className={r.confidencePct >= 70 ? 'tabular-nums font-bold text-[#36D399]' : 'tabular-nums text-[#FFC53D]'}>
            {r.potentialDisplay}
          </span>
        ),
      },
      {
        id: 'confidence',
        label: 'Confiança',
        essential: true,
        align: 'right',
        render: (r) => (
          <span className={r.confidencePct >= 80 ? 'font-bold text-[#36D399]' : r.confidencePct >= 60 ? 'text-[#FFC53D]' : 'text-[#F87171]'}>
            {r.confidencePct}%
          </span>
        ),
      },
      {
        id: 'stage',
        label: 'Estágio',
        essential: true,
        render: (r) => <span className="text-[#C6D4E5]">{r.stageLabel}</span>,
      },
      {
        id: 'cost',
        label: 'Custo Est.',
        essential: false,
        align: 'right',
        render: (r) => <span>{r.estimatedCost !== null ? formatCurrencyShortBRL(r.estimatedCost) : 'N/D'}</span>,
      },
      {
        id: 'tacticalFit',
        label: 'Adeq. Tát.',
        essential: false,
        align: 'right',
        render: (r) => <span>{r.tacticalFitPct !== null ? `${r.tacticalFitPct}%` : 'N/D'}</span>,
      },
      {
        id: 'personality',
        label: 'Personalidade',
        essential: false,
        defaultSortDir: 'asc',
        render: (r) => <span className="text-[#9EB2C9]">{r.personalitySummary}</span>,
      },
      {
        id: 'daysRemaining',
        label: 'Dias Rest.',
        essential: false,
        align: 'right',
        render: (r) => <span>{r.daysRemaining !== null ? `${r.daysRemaining}d` : 'N/D'}</span>,
      },
      {
        id: 'missionStatus',
        label: 'Missão',
        essential: false,
        defaultSortDir: 'asc',
        render: (r) => <span className="text-[#9EB2C9]">{r.missionStatus}</span>,
      },
      {
        id: 'recommendation',
        label: 'Recomendação',
        essential: true,
        defaultSortDir: 'asc',
        render: (r) => <span className="font-semibold text-[#6CC4F5]">{r.recommendation}</span>,
      },
    ],
    []
  );

  return (
    <section aria-label="Central Estruturada de Prospecção" className="stadium-panel space-y-2.5 p-3 sm:p-4">
      <div>
        <h3 className="font-display text-sm font-bold uppercase tracking-wide text-[#6CC4F5]">
          Tabela de Relatórios de Prospecção e Confiança
        </h3>
        <p className="text-xs text-[#9EB2C9]">
          Potencial exato e personalidade só são revelados conforme a confiança do olheiro avança; jovens da base ficam sempre em faixa
        </p>
      </div>

      <TableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar prospecto ou região..."
        totalCount={rows.length}
        filteredCount={sortedRows.length}
        activeFilterCount={stageFilter !== 'ALL' ? 1 : 0}
        onResetFilters={() => {
          setSearch('');
          setStageFilter('ALL');
        }}
      >
        {(
          [
            ['ALL', 'Todos'],
            ['descoberto', 'Descoberto'],
            ['em_observacao', 'Em observação'],
            ['parcial', 'Relatório parcial'],
            ['completo', 'Relatório completo'],
          ] as const
        ).map(([id, label]) => (
          <FilterChip
            key={id}
            label={label}
            active={stageFilter === id}
            onClick={() => setStageFilter(id)}
          />
        ))}
      </TableToolbar>

      <DataTable
        ariaLabel="Tabela de relatórios de olheiros"
        rows={sortedRows}
        columns={columns}
        getRowId={(r) => r.id}
        sort={sort}
        onToggleSort={toggleSort}
        densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
        compact={responsive.isLandscapeMobile}
        maxHeightClass="max-h-[340px]"
        emptyTitle="Nenhum relatório de olheiro ainda"
        emptyDescription="Envie um olheiro regional acima e avance os dias para descobrir e observar prospectos."
      />
    </section>
  );
}

// ============================================================================
// PRIORIDADE 7: TRAINING LOAD, RISK & FOCUS MATRIX TABLE
// ============================================================================

export function TrainingDataTable({
  state,
  userClub,
  onSetTrainingFocus,
}: {
  state: GameState;
  userClub: Club;
  onSetTrainingFocus: (focus: TrainingFocus) => void;
}) {
  const responsive = useResponsiveTable();
  const [subTab, setSubTab] = useState<'elenco' | 'focos'>('elenco');
  const [search, setSearch] = useState('');

  const squadRows = useMemo(() => projectTrainingSquadRows(state, userClub), [state, userClub]);
  const focusMatrix = useMemo(() => projectTrainingFocusMatrix(), []);

  const filteredSquad = useMemo(
    () =>
      filterRowsWithPredicates(
        squadRows,
        search,
        (r) => `${r.playerName} ${r.positionLabel} ${r.individualFocusLabel} ${r.staffRecommendation}`,
        []
      ),
    [squadRows, search]
  );

  const squadAccessors = useMemo<Record<string, (r: TrainingSquadRow) => SortValue>>(
    () => ({
      playerName: (r) => r.playerName,
      focus: (r) => r.individualFocusLabel,
      intensity: (r) => r.intensityLabel,
      loadScore: (r) => r.loadScore,
      fatigue: (r) => r.fatigue,
      injuryRisk: (r) => (r.injuryRiskLabel === 'Alto' ? 3 : r.injuryRiskLabel === 'Moderado' ? 2 : 1),
      recentProgression: (r) => r.recentProgression,
      satisfaction: (r) => r.satisfaction,
      expectedMinutes: (r) => r.expectedMinutes,
      staffRecommendation: (r) => r.staffRecommendation,
    }),
    []
  );
  const { sort, toggleSort, sortedRows } = useTableSorting(filteredSquad, squadAccessors, {
    columnId: 'loadScore',
    direction: 'desc',
  });

  const focusAccessors = useMemo<Record<string, (r: TrainingFocusMatrixRow) => SortValue>>(
    () => ({
      label: (r) => r.label,
      expectedGain: (r) => r.expectedGain,
      physicalCost: (r) => {
        const parsed = parseInt(r.physicalCost, 10);
        return Number.isNaN(parsed) ? r.physicalCost : parsed;
      },
      injuryRisk: (r) =>
        r.injuryRisk.startsWith('Elevado') ? 3 : r.injuryRisk === 'Normal' ? 2 : 1,
      tacticalBenefit: (r) => r.tacticalBenefit,
      moraleEffect: (r) => {
        const parsed = parseInt(r.moraleEffect, 10);
        return Number.isNaN(parsed) ? 0 : parsed;
      },
    }),
    []
  );
  const {
    sort: focusSort,
    toggleSort: toggleFocusSort,
    sortedRows: sortedFocusMatrix,
  } = useTableSorting(focusMatrix, focusAccessors, {
    columnId: 'label',
    direction: 'asc',
  });

  const squadColumns = useMemo<DataTableColumn<TrainingSquadRow>[]>(
    () => [
      {
        id: 'playerName',
        label: 'Jogador',
        sticky: true,
        essential: true,
        defaultSortDir: 'asc',
        render: (r) => (
          <div>
            <span className="font-semibold text-white">{r.playerName}</span>{' '}
            <span className="text-[10px] text-[#6CC4F5]">({r.positionLabel})</span>
          </div>
        ),
      },
      { id: 'focus', label: 'Foco Indiv.', essential: true, defaultSortDir: 'asc', render: (r) => <span>{r.individualFocusLabel}</span> },
      { id: 'intensity', label: 'Intensidade', essential: false, defaultSortDir: 'asc', render: (r) => <span>{r.intensityLabel}</span> },
      {
        id: 'loadScore',
        label: 'Carga',
        essential: true,
        align: 'right',
        render: (r) => (
          <span className={r.loadScore >= 80 ? 'font-bold text-[#F87171]' : r.loadScore >= 65 ? 'text-[#FFC53D]' : 'text-[#36D399]'}>
            {r.loadScore}/100
          </span>
        ),
      },
      {
        id: 'fatigue',
        label: 'Fadiga',
        essential: true,
        align: 'right',
        render: (r) => (
          <span className={r.fatigue >= 35 ? 'font-bold text-[#F87171]' : 'text-[#C6D4E5]'}>
            {r.fatigue}%
          </span>
        ),
      },
      {
        id: 'injuryRisk',
        label: 'Risco Lesão',
        essential: true,
        render: (r) => (
          <span
            className={`font-bold ${
              r.injuryRiskLabel === 'Alto'
                ? 'text-[#F87171]'
                : r.injuryRiskLabel === 'Moderado'
                  ? 'text-[#FFC53D]'
                  : 'text-[#36D399]'
            }`}
          >
            {r.injuryRiskLabel}
          </span>
        ),
      },
      { id: 'recentProgression', label: 'Evolução', essential: false, render: (r) => <span className="text-[#9EB2C9]">{r.recentProgression}</span> },
      { id: 'satisfaction', label: 'Satisfação', essential: false, align: 'right', render: (r) => <span>{r.satisfaction}</span> },
      { id: 'expectedMinutes', label: 'Minutos Esp.', essential: false, defaultSortDir: 'asc', render: (r) => <span className="text-[#C6D4E5]">{r.expectedMinutes}</span> },
      { id: 'staffRecommendation', label: 'Recomendação', essential: true, defaultSortDir: 'asc', render: (r) => <span className="text-[#6CC4F5]">{r.staffRecommendation}</span> },
    ],
    []
  );

  const focusColumns = useMemo<DataTableColumn<TrainingFocusMatrixRow>[]>(
    () => [
      {
        id: 'label',
        label: 'Foco Semanal',
        sticky: true,
        essential: true,
        defaultSortDir: 'asc',
        render: (r) => (
          <span className={state.trainingFocus === r.id ? 'font-bold text-[#36D399]' : 'font-semibold text-white'}>
            {r.label} {state.trainingFocus === r.id ? '(Ativo)' : ''}
          </span>
        ),
      },
      { id: 'expectedGain', label: 'Ganho Esperado', essential: true, defaultSortDir: 'asc', render: (r) => <span>{r.expectedGain}</span> },
      { id: 'physicalCost', label: 'Custo Físico', essential: true, render: (r) => <span className="tabular-nums">{r.physicalCost}</span> },
      { id: 'injuryRisk', label: 'Risco', essential: true, render: (r) => <span>{r.injuryRisk}</span> },
      { id: 'tacticalBenefit', label: 'Benefício Tático', essential: false, defaultSortDir: 'asc', render: (r) => <span>{r.tacticalBenefit}</span> },
      { id: 'moraleEffect', label: 'Moral', essential: false, render: (r) => <span>{r.moraleEffect}</span> },
      {
        id: 'action',
        label: 'Aplicar',
        essential: true,
        sortable: false,
        align: 'right',
        render: (r) => (
          <button
            type="button"
            disabled={state.trainingFocus === r.id}
            onClick={(e) => {
              e.stopPropagation();
              onSetTrainingFocus(r.id);
            }}
            className="min-h-[30px] rounded bg-[#2E7CF6] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#3B88FF] disabled:bg-[#1D6F52] disabled:opacity-80"
          >
            {state.trainingFocus === r.id ? 'Ativo' : 'Selecionar'}
          </button>
        ),
      },
    ],
    [onSetTrainingFocus, state.trainingFocus]
  );

  return (
    <section aria-label="Tabela Semanal de Treino e Carga Física" className="stadium-panel space-y-2.5 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wide text-[#6CC4F5]">
            Treinamento Semanal · Carga, Fadiga e Risco
          </h3>
          <p className="text-xs text-[#9EB2C9]">
            Impactos reais calculados pelo motor de microciclo e intensidade
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-white/10 bg-[#151816] p-1">
          <button
            type="button"
            onClick={() => setSubTab('elenco')}
            className={`min-h-[32px] rounded px-3 py-1 text-xs font-bold ${
              subTab === 'elenco' ? 'bg-[#2E7CF6] text-white' : 'text-[#9EB2C9] hover:text-white'
            }`}
          >
            Por Jogador ({squadRows.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('focos')}
            className={`min-h-[32px] rounded px-3 py-1 text-xs font-bold ${
              subTab === 'focos' ? 'bg-[#2E7CF6] text-white' : 'text-[#9EB2C9] hover:text-white'
            }`}
          >
            Matriz de Focos ({focusMatrix.length})
          </button>
        </div>
      </div>

      {subTab === 'elenco' ? (
        <>
          <TableToolbar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Filtrar atleta no treino..."
            totalCount={squadRows.length}
            filteredCount={sortedRows.length}
          />
          <DataTable
            ariaLabel="Tabela de carga de treinamento por jogador"
            rows={sortedRows}
            columns={squadColumns}
            getRowId={(r) => r.playerId}
            sort={sort}
            onToggleSort={toggleSort}
            densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
            compact={responsive.isLandscapeMobile}
            maxHeightClass="max-h-[360px]"
          />
        </>
      ) : (
        <DataTable
          ariaLabel="Matriz comparativa de focos de treinamento"
          rows={sortedFocusMatrix}
          columns={focusColumns}
          getRowId={(r) => r.id}
          sort={focusSort}
          onToggleSort={toggleFocusSort}
          densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
          compact={responsive.isLandscapeMobile}
          maxHeightClass="max-h-[360px]"
        />
      )}
    </section>
  );
}

// ============================================================================
// PRIORIDADE 8: FINANCE LEDGER MONTHLY COMPARISON & CHART
// ============================================================================

export function FinanceDataPanel({
  state,
  userClub,
}: {
  state: GameState;
  userClub: Club;
}) {
  const responsive = useResponsiveTable();
  const [catFilter, setCatFilter] = useState<FinanceEntry['category'] | 'ALL'>('ALL');
  const summary = useMemo(() => projectFinanceSummary(state, userClub), [state, userClub]);

  const filteredLedger = useMemo(
    () =>
      summary.recentEntries.filter((e) => catFilter === 'ALL' || e.category === catFilter).slice(0, 60),
    [summary.recentEntries, catFilter]
  );

  const maxAbsMonthly = Math.max(
    1,
    ...summary.monthlyComparison.map((r) => Math.max(Math.abs(r.currentMonth), Math.abs(r.previousMonth)))
  );

  const compAccessors = useMemo<Record<string, (r: FinanceMonthlyComparisonRow) => SortValue>>(
    () => ({
      cat: (r) => r.categoryLabel,
      cur: (r) => r.currentMonth,
      prev: (r) => r.previousMonth,
      var: (r) => r.variation,
    }),
    []
  );
  const {
    sort: compSort,
    toggleSort: toggleCompSort,
    sortedRows: sortedMonthlyComparison,
  } = useTableSorting(summary.monthlyComparison, compAccessors, {
    columnId: 'cur',
    direction: 'desc',
  });

  const ledgerAccessors = useMemo<Record<string, (e: FinanceEntry) => SortValue>>(
    () => ({
      day: (e) => e.day,
      label: (e) => e.label,
      category: (e) => e.category,
      amount: (e) => e.amount,
      balanceAfter: (e) => (typeof e.balanceAfter === 'number' ? e.balanceAfter : null),
    }),
    []
  );
  const {
    sort: ledgerSort,
    toggleSort: toggleLedgerSort,
    sortedRows: sortedLedger,
  } = useTableSorting(filteredLedger, ledgerAccessors, {
    columnId: 'day',
    direction: 'desc',
  });

  const compColumns = useMemo<DataTableColumn<FinanceMonthlyComparisonRow>[]>(
    () => [
      { id: 'cat', label: 'Categoria', sticky: true, essential: true, defaultSortDir: 'asc', render: (r) => <span className="font-semibold text-white">{r.categoryLabel}</span> },
      {
        id: 'cur',
        label: 'Mês Atual (30d)',
        essential: true,
        align: 'right',
        render: (r) => (
          <span className={r.currentMonth > 0 ? 'tabular-nums text-[#36D399]' : r.currentMonth < 0 ? 'tabular-nums text-[#F87171]' : 'tabular-nums text-[#9EB2C9]'}>
            {r.currentMonth >= 0 ? `+${formatCurrencyShortBRL(r.currentMonth)}` : formatCurrencyShortBRL(r.currentMonth)}
          </span>
        ),
      },
      {
        id: 'prev',
        label: 'Mês Anterior',
        essential: true,
        align: 'right',
        render: (r) => (
          <span className="tabular-nums text-[#9EB2C9]">
            {r.previousMonth >= 0 ? `+${formatCurrencyShortBRL(r.previousMonth)}` : formatCurrencyShortBRL(r.previousMonth)}
          </span>
        ),
      },
      {
        id: 'var',
        label: 'Variação',
        essential: true,
        align: 'right',
        render: (r) => (
          <span className={r.variation > 0 ? 'tabular-nums font-bold text-[#36D399]' : r.variation < 0 ? 'tabular-nums font-bold text-[#F87171]' : 'tabular-nums text-[#9EB2C9]'}>
            {r.variation >= 0 ? `+${formatCurrencyShortBRL(r.variation)}` : formatCurrencyShortBRL(r.variation)}
          </span>
        ),
      },
    ],
    []
  );

  const ledgerColumns = useMemo<DataTableColumn<FinanceEntry>[]>(
    () => [
      { id: 'day', label: 'Data', sticky: true, essential: true, render: (e) => <span className="tabular-nums text-[#9EB2C9]">{formatCareerDate(e.day, state.seasonYear)}</span> },
      { id: 'label', label: 'Lançamento', essential: true, defaultSortDir: 'asc', render: (e) => <span className="text-white">{e.label}</span> },
      { id: 'category', label: 'Categoria', essential: false, defaultSortDir: 'asc', render: (e) => <span className="capitalize text-[#9EB2C9]">{e.category}</span> },
      {
        id: 'amount',
        label: 'Valor',
        essential: true,
        align: 'right',
        render: (e) => (
          <span className={`tabular-nums font-bold ${e.amount >= 0 ? 'text-[#36D399]' : 'text-[#F87171]'}`}>
            {e.amount >= 0 ? `+${formatCurrencyShortBRL(e.amount)}` : formatCurrencyShortBRL(e.amount)}
          </span>
        ),
      },
      {
        id: 'balanceAfter',
        label: 'Saldo Após',
        essential: false,
        align: 'right',
        render: (e) => (
          <span className="tabular-nums text-[#C6D4E5]">
            {typeof e.balanceAfter === 'number' ? formatCurrencyShortBRL(e.balanceAfter) : 'N/D'}
          </span>
        ),
      },
    ],
    [state.seasonYear]
  );

  return (
    <section aria-label="Comparação Financeira Mensal e Extrato do Ledger" className="stadium-panel space-y-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wide text-[#6CC4F5]">
            Balanço Mensal e Projeção de Caixa (Ledger Real)
          </h3>
          <p className="text-xs text-[#9EB2C9]">
            Todos os valores vêm diretamente do livro-razão financeiro do motor
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs tabular-nums">
          <span className="text-[#9EB2C9]">
            Situação:{' '}
            <strong className="text-white">{summary.situationLabel}</strong>
          </span>
          <span className="text-[#9EB2C9]">
            Dívida:{' '}
            <strong className="text-[#F87171]">{formatCurrencyShortBRL(summary.debt)}</strong>
          </span>
          <span className="text-[#9EB2C9]">
            Resultado mensal:{' '}
            <strong className={summary.operatingResult >= 0 ? 'text-[#36D399]' : 'text-[#F87171]'}>
              {formatCurrencyShortBRL(summary.operatingResult)}
            </strong>
          </span>
          <span className="text-[#9EB2C9]">
            Projeção 30d:{' '}
            <strong className={summary.projectedCash30d >= 0 ? 'text-[#36D399]' : 'text-[#F87171]'}>
              {formatCurrencyShortBRL(summary.projectedCash30d)}
            </strong>
          </span>
          <span className="text-[#9EB2C9]">
            Compromissos futuros:{' '}
            <strong className="text-[#FFC53D]">{formatCurrencyShortBRL(summary.futureCommitments)}</strong>
          </span>
        </div>
      </div>

      {/* Lightweight scaled horizontal bar comparison */}
      <div className="rounded-lg border border-white/10 bg-[#151816] p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-[#9EB2C9]">
          <span className="font-bold uppercase tracking-wide text-white">Tendência 30 Dias (Escala Relativa)</span>
          <span>Verde = Receita · Vermelho = Despesa</span>
        </div>
        <div className="space-y-1.5">
          {summary.monthlyComparison.map((row) => {
            const pct = Math.min(100, Math.round((Math.abs(row.currentMonth) / maxAbsMonthly) * 100));
            return (
              <div key={row.id} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                <span className="col-span-4 truncate text-[#C6D4E5]">{row.categoryLabel}</span>
                <div className="col-span-5 h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full ${row.currentMonth >= 0 ? 'bg-[#36D399]' : 'bg-[#F87171]'}`}
                    style={{ width: `${Math.max(row.currentMonth === 0 ? 0 : 4, pct)}%` }}
                  />
                </div>
                <span className="col-span-3 text-right tabular-nums text-white">
                  {row.currentMonth >= 0
                    ? `+${formatCurrencyShortBRL(row.currentMonth)}`
                    : formatCurrencyShortBRL(row.currentMonth)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <DataTable
        ariaLabel="Comparação financeira mensal"
        rows={sortedMonthlyComparison}
        columns={compColumns}
        getRowId={(r) => r.id}
        sort={compSort}
        onToggleSort={toggleCompSort}
        compact
        maxHeightClass="max-h-[260px]"
      />

      <div className="space-y-2 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-white">
            Extrato Detalhado ({filteredLedger.length})
          </span>
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['ALL', 'Tudo'],
                ['salarios', 'Salários'],
                ['bilheteria', 'Bilheteria'],
                ['patrocinio', 'Patrocínio'],
                ['transferencia', 'Transferências'],
                ['premiacao', 'Premiações'],
              ] as const
            ).map(([cat, label]) => (
              <FilterChip
                key={cat}
                label={label}
                active={catFilter === cat}
                onClick={() => setCatFilter(cat)}
              />
            ))}
          </div>
        </div>
        <DataTable
          ariaLabel="Extrato completo do livro-razão financeiro"
          rows={sortedLedger}
          columns={ledgerColumns}
          getRowId={(e) => e.id}
          sort={ledgerSort}
          onToggleSort={toggleLedgerSort}
          densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
          compact={responsive.isLandscapeMobile}
          maxHeightClass="max-h-[280px]"
          emptyTitle="Sem lançamentos nesta categoria"
          emptyDescription="Avance o calendário ou realize operações para registrar entradas no livro-razão."
        />
      </div>
    </section>
  );
}

// ============================================================================
// MERCADO DE TREINADORES EM TABELA
// ============================================================================

export function ManagerMarketDataTable({
  state,
  onAcceptManagerJob,
  onApplyManagerJob,
  onCompleteManagerInterview,
  onRefreshManagerMarket,
}: {
  state: GameState;
  onAcceptManagerJob?: (openingId: string) => void;
  onApplyManagerJob?: (openingId: string) => void;
  onCompleteManagerInterview?: (openingId: string, selectedOptionIds: string[]) => void;
  onRefreshManagerMarket?: () => void;
}) {
  const responsive = useResponsiveTable();
  const rows = useMemo(() => projectManagerMarketRows(state), [state]);
  const [activeInterviewId, setActiveInterviewId] = useState<string | null>(null);
  const [interviewAnswers, setInterviewAnswers] = useState<Record<string, Record<number, string>>>({});

  const activeInterviewOpening = useMemo(() => {
    const applied = (state.managerJobOpenings ?? []).filter(
      (o) => o.applicationStatus === 'applied' && (o.interviewQuestions?.length ?? 0) > 0
    );
    if (applied.length === 0) return null;
    return applied.find((o) => o.id === activeInterviewId) ?? applied[0];
  }, [state.managerJobOpenings, activeInterviewId]);

  const accessors = useMemo<Record<string, (r: ManagerMarketTableRow) => SortValue>>(
    () => ({
      clubName: (r) => r.clubName,
      country: (r) => r.country,
      division: (r) => r.division,
      reputation: (r) => r.reputation,
      monthlySalary: (r) => r.monthlySalary,
      duration: (r) => r.durationMonths,
      budget: (r) => r.budget,
      objective: (r) => r.objective,
      pressure: (r) => (r.pressureLabel === 'Alta' ? 3 : r.pressureLabel === 'Média' ? 2 : 1),
      firingRisk: (r) => (r.firingRiskLabel === 'Alto' ? 3 : r.firingRiskLabel === 'Moderado' ? 2 : 1),
      coachFitPct: (r) => r.coachFitPct,
      status: (r) => r.statusLabel,
    }),
    []
  );
  const { sort, toggleSort, sortedRows } = useTableSorting(rows, accessors, {
    columnId: 'coachFitPct',
    direction: 'desc',
  });

  const columns = useMemo<DataTableColumn<ManagerMarketTableRow>[]>(
    () => [
      { id: 'clubName', label: 'Clube', sticky: true, essential: true, defaultSortDir: 'asc', render: (r) => <span className="font-semibold text-white">{r.clubName}</span> },
      { id: 'country', label: 'País', essential: false, defaultSortDir: 'asc', render: (r) => <span>{r.country}</span> },
      { id: 'division', label: 'Divisão', essential: true, defaultSortDir: 'asc', render: (r) => <span className="text-[#9EB2C9]">{r.division}</span> },
      { id: 'reputation', label: 'Rep.', essential: true, align: 'right', render: (r) => <span className="tabular-nums font-bold text-white">{r.reputation}</span> },
      { id: 'monthlySalary', label: 'Salário/mês', essential: true, align: 'right', render: (r) => <span className="tabular-nums">{formatCurrencyShortBRL(r.monthlySalary)}</span> },
      { id: 'duration', label: 'Duração', essential: false, align: 'right', render: (r) => <span>{r.durationMonths}m</span> },
      { id: 'budget', label: 'Orçamento', essential: true, align: 'right', render: (r) => <span className="tabular-nums text-[#36D399]">{formatCurrencyShortBRL(r.budget)}</span> },
      { id: 'objective', label: 'Objetivo', essential: false, defaultSortDir: 'asc', render: (r) => <span className="text-[#C6D4E5]">{r.objective}</span> },
      { id: 'pressure', label: 'Pressão', essential: false, render: (r) => <span className={r.pressureLabel === 'Alta' ? 'text-[#F87171]' : 'text-[#FFC53D]'}>{r.pressureLabel}</span> },
      { id: 'firingRisk', label: 'Risco Dem.', essential: false, render: (r) => <span>{r.firingRiskLabel}</span> },
      { id: 'coachFitPct', label: 'Compatib.', essential: true, align: 'right', render: (r) => <span className="tabular-nums font-bold text-[#6CC4F5]">{r.coachFitPct}%</span> },
      { id: 'status', label: 'Situação', essential: false, defaultSortDir: 'asc', render: (r) => <span className="text-[#9EB2C9]">{r.statusLabel}</span> },
      {
        id: 'action',
        label: 'Ação',
        essential: true,
        sortable: false,
        align: 'right',
        render: (r) => {
          const status = r.offer.applicationStatus;
          if (status === 'rejected') {
            return (
              <span className="inline-block rounded bg-white/[0.06] px-2 py-1 text-[11px] font-semibold text-[#9EB2C9]">
                Recusado
              </span>
            );
          }
          if (status === 'applied') {
            return (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveInterviewId(r.id);
                }}
                className="min-h-[30px] rounded bg-[#FFC53D] px-2.5 py-1 text-[11px] font-bold text-[#111412] hover:bg-[#FFD466]"
              >
                Entrevista
              </button>
            );
          }
          if (
            r.offer.kind === 'vaga_aberta' &&
            status !== 'offered' &&
            onApplyManagerJob
          ) {
            return (
              <button
                type="button"
                disabled={!r.eligible}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveInterviewId(r.id);
                  onApplyManagerJob(r.id);
                }}
                className="min-h-[30px] rounded bg-[#2E7CF6] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#3B88FF] disabled:opacity-40"
              >
                {r.eligible ? 'Candidatar-se' : 'Bloqueado'}
              </button>
            );
          }
          return onAcceptManagerJob ? (
            <button
              type="button"
              disabled={!r.eligible}
              onClick={(e) => {
                e.stopPropagation();
                onAcceptManagerJob(r.id);
              }}
              className="min-h-[30px] rounded bg-[#10B981] px-2.5 py-1 text-[11px] font-bold text-[#06130E] hover:bg-[#34D399] disabled:opacity-40"
            >
              {r.eligible ? 'Assumir Clube' : 'Bloqueado'}
            </button>
          ) : (
            <span className="text-[#9EB2C9]">N/D</span>
          );
        },
      },
    ],
    [onAcceptManagerJob, onApplyManagerJob]
  );

  return (
    <section aria-label="Mercado de Treinadores em Tabela" className="stadium-panel space-y-2.5 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wide text-[#FFC53D]">
            Mercado de Treinadores · Propostas e Vagas
          </h3>
          <p className="text-xs text-[#9EB2C9]">
            Compare salário, orçamento, pressão e compatibilidade com seu perfil técnico
          </p>
        </div>
        {onRefreshManagerMarket && (
          <button
            type="button"
            onClick={onRefreshManagerMarket}
            className="min-h-[34px] rounded-md border border-white/15 bg-[#1D201E] px-3 py-1 text-xs font-semibold text-white hover:bg-[#282B28]"
          >
            Atualizar Vagas
          </button>
        )}
      </div>

      <DataTable
        ariaLabel="Tabela comparativa de propostas no mercado de treinadores"
        rows={sortedRows}
        columns={columns}
        getRowId={(r) => r.id}
        sort={sort}
        onToggleSort={toggleSort}
        densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
        compact={responsive.isLandscapeMobile}
        maxHeightClass="max-h-[320px]"
        emptyTitle="Nenhuma vaga aberta no momento"
        emptyDescription="Clique em Atualizar Vagas ou avance rodadas para receber novas procuras de clubes."
      />

      {activeInterviewOpening && activeInterviewOpening.interviewQuestions && onCompleteManagerInterview && (
        <div
          aria-label={`Entrevista com ${activeInterviewOpening.shortName}`}
          className="space-y-3 rounded-[10px] border border-[#FFC53D]/40 bg-[#191C1A] p-3.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
            <div>
              <div className="font-bold uppercase tracking-wide text-[#FFC53D]">
                Entrevista de Diretoria · {activeInterviewOpening.clubName}
              </div>
              <p className="text-[11px] text-[#9EB2C9]">
                Responda às 3 perguntas para receber a decisão do conselho gestor.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-white/70">
              {activeInterviewOpening.leagueName} · Rep. {activeInterviewOpening.reputation}
            </span>
          </div>

          <div className="space-y-3">
            {activeInterviewOpening.interviewQuestions.map((q, qIdx) => {
              const selectedMap = interviewAnswers[activeInterviewOpening.id] ?? {};
              const pickedId = selectedMap[qIdx] ?? q.options[0]?.id ?? '';
              return (
                <fieldset key={q.id} className="space-y-1.5 rounded-[8px] border border-white/[0.07] bg-white/[0.02] p-2.5">
                  <legend className="px-1 font-semibold text-white">
                    {qIdx + 1}. {q.prompt}
                  </legend>
                  <div className="space-y-1">
                    {q.options.map((opt) => (
                      <label
                        key={opt.id}
                        className="flex cursor-pointer items-start gap-2 rounded px-2 py-1 text-[11px] text-white/85 hover:bg-white/[0.04]"
                      >
                        <input
                          type="radio"
                          name={`interview-${activeInterviewOpening.id}-q${qIdx}`}
                          checked={pickedId === opt.id}
                          onChange={() =>
                            setInterviewAnswers((prev) => ({
                              ...prev,
                              [activeInterviewOpening.id]: {
                                ...(prev[activeInterviewOpening.id] ?? {}),
                                [qIdx]: opt.id,
                              },
                            }))
                          }
                          className="mt-0.5 accent-[#FFC53D]"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                const selectedMap = interviewAnswers[activeInterviewOpening.id] ?? {};
                const chosenIds = activeInterviewOpening.interviewQuestions!.map(
                  (q, idx) => selectedMap[idx] ?? q.options[0]?.id ?? ''
                );
                onCompleteManagerInterview(activeInterviewOpening.id, chosenIds);
              }}
              className="btn-confirm focus-ring min-h-[36px] rounded-[8px] px-4 py-1.5 text-xs font-bold"
            >
              Enviar Respostas
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
