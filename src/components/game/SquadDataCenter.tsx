import React, { useMemo, useState } from 'react';
import {
  ShieldAlertIcon,
  StarCrestIcon,
  TransferArrowsIcon,
} from './PranchetaIcons';
import { INDIVIDUAL_TRAINING_LABELS } from '../../game/cm16Systems';
import { formatCurrencyShortBRL } from '../../game/simulationLoop';
import {
  projectContractPendencies,
  projectSquadRows,
  type ContractPendencyRow,
  type SquadStatusLabel,
  type SquadTableRow,
} from '../../game/tableProjections';
import type {
  Club,
  GameState,
  IndividualTrainingFocus,
  Player,
  PlayerPosition,
} from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';
import { useResponsiveTable } from '../../hooks/useResponsiveTable';
import { filterRowsWithPredicates } from '../../hooks/useTableFiltering';
import { useTablePreferences } from '../../hooks/useTablePreferences';
import { useTableSorting, type SortValue } from '../../hooks/useTableSorting';
import { DataTable, formatND, type DataTableColumn } from '../data/DataTable';
import { FilterChip } from '../data/FilterChip';
import { TableToolbar } from '../data/TableToolbar';

export interface SquadDataCenterProps {
  state: GameState;
  club: Club;
  selectedPlayerId: string | null;
  onSelectPlayer: (player: Player) => void;
  onRenewContract: (playerId: string) => void;
  onSellPlayer: (playerId: string) => void;
  onToggleLoanList?: (playerId: string) => void;
  onStartPlayerConversation?: (playerId: string) => void;
  onSetIndividualTraining?: (playerId: string, focus: IndividualTrainingFocus) => void;
  onOpenMarket?: () => void;
  initialExpiringOnly?: boolean;
}

const DEFAULT_VISIBLE_SQUAD_COLS = [
  'name',
  'position',
  'age',
  'overall',
  'potential',
  'form',
  'stamina',
  'morale',
  'appearances',
  'goals',
  'assists',
  'averageRating',
  'weeklyWage',
  'contractYears',
  'squadStatus',
  'tacticCompatibility',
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

export function SquadDataCenter({
  state,
  club,
  selectedPlayerId,
  onSelectPlayer,
  onRenewContract,
  onSellPlayer,
  onToggleLoanList,
  onStartPlayerConversation,
  onSetIndividualTraining,
  initialExpiringOnly = false,
}: SquadDataCenterProps) {
  const responsive = useResponsiveTable();
  const [viewMode, setViewMode] = useState<'elenco' | 'pendencias'>('elenco');

  // Filters
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<PlayerPosition | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<SquadStatusLabel | 'ALL'>('ALL');
  const [maxAge, setMaxAge] = useState<number>(0);
  const [minOvr, setMinOvr] = useState<number>(0);
  const [minPot, setMinPot] = useState<number>(0);
  const [minStamina, setMinStamina] = useState<number>(0);
  const [maxWage, setMaxWage] = useState<number>(0);
  const [expiringOnly, setExpiringOnly] = useState<boolean>(initialExpiringOnly);

  // Multi-select for side-by-side comparison
  const [compareIds, setCompareIds] = useState<Set<string>>(new Set());

  const { visibleColumnIds, densityMode, toggleColumn, setDensityMode, resetPreferences } =
    useTablePreferences(
      'squad-data-center',
      DEFAULT_VISIBLE_SQUAD_COLS,
      responsive.isLandscapeMobile ? 'essencial' : 'completo'
    );

  const allRows = useMemo(() => projectSquadRows(club), [club]);
  const pendencies = useMemo(() => projectContractPendencies(state, club), [state, club]);

  const filteredRows = useMemo(
    () =>
      filterRowsWithPredicates(
        allRows,
        search,
        (r) => `${r.name} ${r.shortName} ${r.positionLabel} ${r.nationality} ${r.squadStatus}`,
        [
          (r) => posFilter === 'ALL' || r.position === posFilter,
          (r) => statusFilter === 'ALL' || r.squadStatus === statusFilter,
          (r) => maxAge === 0 || r.age <= maxAge,
          (r) => minOvr === 0 || r.overall >= minOvr,
          (r) => minPot === 0 || r.potential >= minPot,
          (r) => minStamina === 0 || r.stamina >= minStamina,
          (r) => maxWage === 0 || r.weeklyWage <= maxWage,
          (r) => !expiringOnly || r.isExpiring,
        ]
      ),
    [allRows, search, posFilter, statusFilter, maxAge, minOvr, minPot, minStamina, maxWage, expiringOnly]
  );

  const sortAccessors = useMemo<Record<string, (r: SquadTableRow) => SortValue>>(
    () => ({
      name: (r) => r.name,
      position: (r) => r.positionLabel,
      age: (r) => r.age,
      overall: (r) => r.overall,
      potential: (r) => r.potential,
      form: (r) => r.form,
      stamina: (r) => r.stamina,
      fatigue: (r) => r.fatigue,
      morale: (r) => r.morale,
      appearances: (r) => r.appearances,
      goals: (r) => r.goals,
      assists: (r) => r.assists,
      xg: (r) => r.xg,
      xa: (r) => r.xa,
      averageRating: (r) => r.averageRating,
      weeklyWage: (r) => r.weeklyWage,
      marketValue: (r) => r.marketValue,
      contractYears: (r) => r.contractYears,
      releaseClause: (r) => r.releaseClauseAmount,
      training: (r) => r.individualTrainingLabel,
      squadStatus: (r) => r.squadStatus,
      familiarity: (r) => r.positionFamiliarityPct,
      tacticCompatibility: (r) => r.tacticCompatibilityPct,
    }),
    []
  );

  const { sort, toggleSort, sortedRows } = useTableSorting(filteredRows, sortAccessors, {
    columnId: 'overall',
    direction: 'desc',
  });

  const activeFilterCount =
    (posFilter !== 'ALL' ? 1 : 0) +
    (statusFilter !== 'ALL' ? 1 : 0) +
    (maxAge > 0 ? 1 : 0) +
    (minOvr > 0 ? 1 : 0) +
    (minPot > 0 ? 1 : 0) +
    (minStamina > 0 ? 1 : 0) +
    (maxWage > 0 ? 1 : 0) +
    (expiringOnly ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setPosFilter('ALL');
    setStatusFilter('ALL');
    setMaxAge(0);
    setMinOvr(0);
    setMinPot(0);
    setMinStamina(0);
    setMaxWage(0);
    setExpiringOnly(false);
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 4) next.add(id);
      return next;
    });
  };

  const comparedPlayers = useMemo(
    () => allRows.filter((r) => compareIds.has(r.id)),
    [allRows, compareIds]
  );

  const columns = useMemo<DataTableColumn<SquadTableRow>[]>(
    () => [
      {
        id: 'name',
        label: 'Jogador',
        sticky: true,
        essential: true,
        defaultSortDir: 'asc',
        minWidthClass: 'min-w-[165px]',
        render: (r) => (
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#1D201E] text-[10px] font-bold tabular-nums text-[#6CC4F5]"
              aria-hidden="true"
            >
              {r.player.shirtNumber ?? r.positionLabel.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <div className="truncate font-semibold text-white">{r.shortName}</div>
              <div className="truncate text-[10px] text-[#8FA4BE]">
                {r.importance} · {r.nationality}
              </div>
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
        render: (r) => (
          <span className="text-[11px] font-bold tabular-nums text-[#6CC4F5]">{r.positionLabel}</span>
        ),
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
        render: (r) => (
          <span className="tabular-nums text-[#36D399]">
            {r.potential}
          </span>
        ),
      },
      {
        id: 'form',
        label: 'Forma',
        essential: false,
        align: 'right',
        render: (r) => (
          <span className={r.form >= 72 ? 'text-[#36D399]' : r.form < 55 ? 'text-[#F87171]' : 'text-[#C6D4E5]'}>
            {Math.round(r.form)}
          </span>
        ),
      },
      {
        id: 'stamina',
        label: 'Condição',
        shortLabel: 'Fôl',
        essential: true,
        align: 'right',
        render: (r) => (
          <span className={r.stamina >= 80 ? 'text-[#36D399]' : r.stamina < 65 ? 'text-[#F87171]' : 'text-[#FFC53D]'}>
            {r.stamina}%
          </span>
        ),
      },
      {
        id: 'fatigue',
        label: 'Fadiga',
        essential: false,
        align: 'right',
        render: (r) => (
          <span className={r.fatigue >= 35 ? 'text-[#F87171]' : 'text-[#9EB2C9]'}>{r.fatigue}%</span>
        ),
      },
      {
        id: 'morale',
        label: 'Moral',
        essential: false,
        align: 'right',
        render: (r) => (
          <span className={r.morale >= 75 ? 'text-[#36D399]' : r.morale < 55 ? 'text-[#F87171]' : 'text-[#C6D4E5]'}>
            {r.morale}
          </span>
        ),
      },
      {
        id: 'appearances',
        label: 'Jogos',
        shortLabel: 'J',
        essential: false,
        align: 'right',
        render: (r) => <span>{r.appearances}</span>,
      },
      {
        id: 'goals',
        label: 'Gols',
        shortLabel: 'G',
        essential: false,
        align: 'right',
        render: (r) => <span className="font-semibold text-white">{r.goals}</span>,
      },
      {
        id: 'assists',
        label: 'Assist.',
        shortLabel: 'A',
        essential: false,
        align: 'right',
        render: (r) => <span>{r.assists}</span>,
      },
      {
        id: 'xg',
        label: 'xG',
        essential: false,
        align: 'right',
        render: (r) => <span className="text-[#9EB2C9]">{r.xg !== null ? r.xg.toFixed(2) : 'N/D'}</span>,
      },
      {
        id: 'xa',
        label: 'xA',
        essential: false,
        align: 'right',
        render: (r) => <span className="text-[#9EB2C9]">{r.xa !== null ? r.xa.toFixed(2) : 'N/D'}</span>,
      },
      {
        id: 'averageRating',
        label: 'Nota',
        essential: false,
        align: 'right',
        render: (r) => (
          <span className={r.averageRating && r.averageRating >= 7.2 ? 'font-bold text-[#FFC53D]' : 'text-[#C6D4E5]'}>
            {r.averageRating !== null ? r.averageRating.toFixed(1) : 'N/D'}
          </span>
        ),
      },
      {
        id: 'weeklyWage',
        label: 'Salário/s',
        essential: false,
        align: 'right',
        render: (r) => <span>{formatCurrencyShortBRL(r.weeklyWage)}</span>,
      },
      {
        id: 'marketValue',
        label: 'Valor',
        essential: false,
        align: 'right',
        render: (r) => <span>{formatCurrencyShortBRL(r.marketValue)}</span>,
      },
      {
        id: 'contractYears',
        label: 'Contrato',
        shortLabel: 'Contr',
        essential: true,
        align: 'right',
        defaultSortDir: 'asc',
        render: (r) => (
          <span className={r.isExpiring ? 'font-bold text-[#F87171]' : 'text-[#C6D4E5]'}>
            {r.contractYears}a
          </span>
        ),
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
        id: 'training',
        label: 'Treino Indiv.',
        essential: false,
        render: (r) =>
          onSetIndividualTraining ? (
            <select
              aria-label={`Foco individual de ${r.shortName}`}
              value={r.individualTraining}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) =>
                onSetIndividualTraining(r.id, e.target.value as IndividualTrainingFocus)
              }
              className="rounded border border-white/15 bg-[#151816] px-1.5 py-1 text-[11px] text-[#D6E2F0]"
            >
              {(Object.keys(INDIVIDUAL_TRAINING_LABELS) as IndividualTrainingFocus[]).map((k) => (
                <option key={k} value={k}>
                  {INDIVIDUAL_TRAINING_LABELS[k].label}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-[#9EB2C9]">{r.individualTrainingLabel}</span>
          ),
      },
      {
        id: 'squadStatus',
        label: 'Status',
        essential: true,
        render: (r) => (
          <span
            className={`text-[11px] font-semibold ${
              r.squadStatus === 'Lesionado' || r.squadStatus === 'Suspenso'
                ? 'text-[#F87171]'
                : r.squadStatus === 'Titular'
                  ? 'text-[#36D399]'
                  : 'text-[#C6D4E5]'
            }`}
          >
            {r.squadStatus}
          </span>
        ),
      },
      {
        id: 'familiarity',
        label: 'Famil. Pos.',
        essential: false,
        align: 'right',
        render: (r) => (
          <span
            className={
              r.positionFamiliarityKind === 'Natural'
                ? 'text-[#36D399]'
                : r.positionFamiliarityKind === 'Treinada'
                  ? 'text-[#6CC4F5]'
                  : r.positionFamiliarityKind === 'Improvisação'
                    ? 'text-[#FFC53D]'
                    : 'text-[#F87171]'
            }
          >
            {r.positionFamiliarityKind} ({r.positionFamiliarityPct}%)
          </span>
        ),
      },
      {
        id: 'tacticCompatibility',
        label: 'Encaixe Tático',
        shortLabel: 'Tát',
        essential: false,
        align: 'right',
        render: (r) => (
          <span className={r.tacticCompatibilityPct >= 80 ? 'font-bold text-[#36D399]' : 'text-[#C6D4E5]'}>
            {r.tacticCompatibilityPct}%
          </span>
        ),
      },
    ],
    [onSetIndividualTraining]
  );

  const columnOptions = useMemo(
    () =>
      columns.map((c) => ({
        id: c.id,
        label: c.label,
        locked: Boolean(c.sticky),
      })),
    [columns]
  );

  // Pendency table columns (Prioridade 3)
  const pendencyColumns = useMemo<DataTableColumn<ContractPendencyRow>[]>(
    () => [
      {
        id: 'urgency',
        label: 'Urgência',
        sticky: true,
        essential: true,
        render: (r) => (
          <span
            className={`font-bold ${
              r.urgency === 'Alta'
                ? 'text-[#F87171]'
                : r.urgency === 'Média'
                  ? 'text-[#FFC53D]'
                  : 'text-[#6CC4F5]'
            }`}
          >
            {r.urgency}
          </span>
        ),
      },
      {
        id: 'player',
        label: 'Jogador',
        essential: true,
        render: (r) => (
          <div>
            <span className="font-semibold text-white">{r.playerName}</span>{' '}
            <span className="text-[10px] text-[#9EB2C9]">({r.positionLabel})</span>
          </div>
        ),
      },
      {
        id: 'problem',
        label: 'Problema',
        essential: true,
        render: (r) => <span className="text-[#D6E2F0]">{r.problem}</span>,
      },
      {
        id: 'deadline',
        label: 'Prazo',
        essential: true,
        render: (r) => <span className="tabular-nums text-[#FFC53D]">{r.deadline}</span>,
      },
      {
        id: 'sportingImpact',
        label: 'Impacto Esportivo',
        essential: false,
        render: (r) => <span className="text-[#9EB2C9]">{r.sportingImpact}</span>,
      },
      {
        id: 'financialImpact',
        label: 'Impacto Financeiro',
        essential: false,
        render: (r) => <span className="text-[#9EB2C9]">{r.financialImpact}</span>,
      },
      {
        id: 'action',
        label: 'Ação Recomendada',
        essential: true,
        sortable: false,
        align: 'right',
        render: (r) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const target = club.players.find((p) => p.id === r.playerId);
              if (target) onSelectPlayer(target);
              if (r.actionKind === 'renew') {
                onRenewContract(r.playerId);
              } else if (r.actionKind === 'conversation' && onStartPlayerConversation) {
                onStartPlayerConversation(r.playerId);
              } else if (r.actionKind === 'loan_list' && onToggleLoanList) {
                onToggleLoanList(r.playerId);
              }
            }}
            className="focus-ring min-h-[32px] rounded-md bg-[#2E7CF6] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#3B88FF]"
          >
            {r.recommendedAction}
          </button>
        ),
      },
    ],
    [club.players, onRenewContract, onSelectPlayer, onStartPlayerConversation, onToggleLoanList]
  );

  return (
    <section
      aria-label="Central de Dados e Contratos do Elenco"
      className="stadium-panel space-y-3 p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wide text-[#6CC4F5] sm:text-base">
            Central de Dados do Elenco · {club.shortName}
          </h3>
          <p className="text-xs text-[#9EB2C9]">
            Tabela configurável, filtros avançados, comparação direta e central de contratos
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#151816] p-1">
          <button
            type="button"
            onClick={() => setViewMode('elenco')}
            className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-bold transition-colors ${
              viewMode === 'elenco' ? 'bg-[#2E7CF6] text-white' : 'text-[#9EB2C9] hover:text-white'
            }`}
          >
            Tabela do Elenco ({club.players.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('pendencias')}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition-colors ${
              viewMode === 'pendencias'
                ? 'bg-[#B45309] text-white'
                : 'text-[#FFC53D] hover:bg-white/5'
            }`}
          >
            <ShieldAlertIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Contratos e Pendências ({pendencies.length})</span>
          </button>
        </div>
      </div>

      {viewMode === 'elenco' ? (
        <>
          <TableToolbar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Buscar por nome, posição, status..."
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
            rightSlot={
              compareIds.size > 0 ? (
                <button
                  type="button"
                  onClick={() => setCompareIds(new Set())}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#36D399]/50 bg-[#16231C] px-2.5 py-1 text-[11px] font-bold text-[#A7F3D0]"
                >
                  <TransferArrowsIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Limpar comparação ({compareIds.size})</span>
                </button>
              ) : undefined
            }
          >
            <select
              aria-label="Filtrar elenco por posição"
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value as PlayerPosition | 'ALL')}
              className="min-h-[34px] rounded-md border border-white/15 bg-[#151816] px-2 text-[11px] text-white"
            >
              <option value="ALL">Posição: Todas</option>
              {ALL_POSITIONS.map((pos) => (
                <option key={pos} value={pos}>
                  {POSITION_LABEL_PT[pos]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar elenco por status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as SquadStatusLabel | 'ALL')}
              className="min-h-[34px] rounded-md border border-white/15 bg-[#151816] px-2 text-[11px] text-white"
            >
              <option value="ALL">Status: Todos</option>
              {(['Titular', 'Banco', 'Lesionado', 'Suspenso', 'List. Venda', 'List. Empréstimo', 'Base'] as const).map(
                (st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                )
              )}
            </select>

            <select
              aria-label="Filtrar por idade máxima"
              value={maxAge}
              onChange={(e) => setMaxAge(Number(e.target.value))}
              className="min-h-[34px] rounded-md border border-white/15 bg-[#151816] px-2 text-[11px] text-white"
            >
              <option value={0}>Idade: Todas</option>
              <option value={21}>Sub-21</option>
              <option value={24}>Até 24 anos</option>
              <option value={29}>Até 29 anos</option>
            </select>

            <select
              aria-label="Filtrar por overall mínimo"
              value={minOvr}
              onChange={(e) => setMinOvr(Number(e.target.value))}
              className="min-h-[34px] rounded-md border border-white/15 bg-[#151816] px-2 text-[11px] text-white"
            >
              <option value={0}>OVR mín.: Todos</option>
              <option value={65}>OVR 65+</option>
              <option value={72}>OVR 72+</option>
              <option value={78}>OVR 78+</option>
            </select>

            <select
              aria-label="Filtrar por potencial mínimo"
              value={minPot}
              onChange={(e) => setMinPot(Number(e.target.value))}
              className="min-h-[34px] rounded-md border border-white/15 bg-[#151816] px-2 text-[11px] text-white"
            >
              <option value={0}>POT mín.: Todos</option>
              <option value={75}>POT 75+</option>
              <option value={82}>POT 82+</option>
            </select>

            <select
              aria-label="Filtrar por condição física mínima"
              value={minStamina}
              onChange={(e) => setMinStamina(Number(e.target.value))}
              className="min-h-[34px] rounded-md border border-white/15 bg-[#151816] px-2 text-[11px] text-white"
            >
              <option value={0}>Fôlego: Todos</option>
              <option value={85}>Prontos (85%+)</option>
              <option value={70}>Jogáveis (70%+)</option>
            </select>

            <select
              aria-label="Filtrar por salário máximo"
              value={maxWage}
              onChange={(e) => setMaxWage(Number(e.target.value))}
              className="min-h-[34px] rounded-md border border-white/15 bg-[#151816] px-2 text-[11px] text-white"
            >
              <option value={0}>Salário: Todos</option>
              <option value={25_000}>Até R$ 25k/s</option>
              <option value={60_000}>Até R$ 60k/s</option>
            </select>

            <FilterChip
              label="Contrato ≤ 1 ano"
              active={expiringOnly}
              tone="warning"
              count={allRows.filter((r) => r.isExpiring).length}
              onClick={() => setExpiringOnly((v) => !v)}
            />
          </TableToolbar>

          {/* Side-by-side comparison tray when 2+ players checked */}
          {comparedPlayers.length >= 2 && (
            <div
              aria-label="Comparação lado a lado de atletas"
              className="rounded-lg border border-[#36D399]/35 bg-[#16231C]/90 p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold uppercase tracking-wide text-[#36D399]">
                  Comparação Direta ({comparedPlayers.length} atletas)
                </span>
                <span className="text-[11px] text-[#9EB2C9]">
                  Marque até 4 caixas na tabela para comparar
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase text-[#9EB2C9]">
                      <th className="py-1.5 pr-3">Métrica</th>
                      {comparedPlayers.map((p) => (
                        <th key={p.id} className="px-2 py-1.5 text-right text-white">
                          {p.shortName} ({p.positionLabel})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {[
                      ['OVR / POT', (p: SquadTableRow) => `${p.overall} / ${p.potential}`],
                      ['Idade · Fôlego', (p: SquadTableRow) => `${p.age}a · ${p.stamina}%`],
                      ['Forma · Moral', (p: SquadTableRow) => `${Math.round(p.form)} · ${p.morale}`],
                      ['Encaixe Tático', (p: SquadTableRow) => `${p.tacticCompatibilityPct}%`],
                      ['Gols · Assist.', (p: SquadTableRow) => `${p.goals}G · ${p.assists}A`],
                      ['Nota Média', (p: SquadTableRow) => (p.averageRating ? p.averageRating.toFixed(1) : 'N/D')],
                      ['Salário · Contrato', (p: SquadTableRow) => `${formatCurrencyShortBRL(p.weeklyWage)} · ${p.contractYears}a`],
                    ].map(([label, getter]) => (
                      <tr key={label as string}>
                        <td className="py-1 pr-3 text-[#9EB2C9]">{label as string}</td>
                        {comparedPlayers.map((p) => (
                          <td key={p.id} className="px-2 py-1 text-right tabular-nums text-white">
                            {(getter as (r: SquadTableRow) => string)(p)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <DataTable
            ariaLabel="Tabela configurável do elenco"
            rows={sortedRows}
            columns={columns}
            getRowId={(r) => r.id}
            visibleColumnIds={visibleColumnIds}
            densityMode={densityMode}
            sort={sort}
            onToggleSort={toggleSort}
            selectedRowId={selectedPlayerId}
            onSelectRow={(r) => onSelectPlayer(r.player)}
            multiSelectIds={compareIds}
            onToggleMultiSelect={toggleCompare}
            compact={responsive.isLandscapeMobile}
            maxHeightClass="max-h-[460px]"
            emptyTitle="Nenhum atleta corresponde aos filtros"
            emptyDescription="Limpe os filtros ativos para voltar a ver todo o elenco."
            emptyActionLabel="Limpar filtros"
            onEmptyAction={resetFilters}
          />

          {/* Quick action bar for currently selected player */}
          {selectedPlayerId && (() => {
            const sel = allRows.find((r) => r.id === selectedPlayerId);
            if (!sel) return null;
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#191C1A] px-3 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <StarCrestIcon className="h-3.5 w-3.5 shrink-0 text-[#FFC53D]" filled aria-hidden="true" />
                  <span className="truncate font-bold text-white">
                    {sel.name} ({sel.positionLabel} · OVR {sel.overall} · Encaixe {sel.tacticCompatibilityPct}%)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onRenewContract(sel.id)}
                    className="min-h-[34px] rounded-md bg-[#1D6F52] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#238563]"
                  >
                    Renovar
                  </button>
                  {onToggleLoanList && (
                    <button
                      type="button"
                      onClick={() => onToggleLoanList(sel.id)}
                      className="min-h-[34px] rounded-md border border-white/15 bg-[#1D201E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#282B28]"
                    >
                      {sel.player.loanListed ? 'Tirar de Empréstimo' : 'Emprestar'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSellPlayer(sel.id)}
                    className="min-h-[34px] rounded-md border border-[#F87171]/40 bg-[#3B151B] px-2.5 py-1 text-[11px] font-bold text-[#FCA5A5] hover:bg-[#521D25]"
                  >
                    {sel.player.transferListed ? 'Tirar de Venda' : 'Listar Venda'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(sel.id)}
                    className="min-h-[34px] rounded-md border border-[#6CC4F5]/40 bg-[#1D201E] px-2.5 py-1 text-[11px] font-semibold text-[#C8DCFF] hover:bg-[#282B28]"
                  >
                    {compareIds.has(sel.id) ? 'Na Comparação' : '+ Comparar'}
                  </button>
                </div>
              </div>
            );
          })()}
        </>
      ) : (
        <DataTable
          ariaLabel="Central de contratos e pendências do elenco"
          rows={pendencies}
          columns={pendencyColumns}
          getRowId={(r) => r.id}
          densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
          compact={responsive.isLandscapeMobile}
          maxHeightClass="max-h-[440px]"
          emptyTitle="Nenhuma pendência crítica no elenco"
          emptyDescription="Contratos, moral, promessas e empréstimos estão sob controle no momento."
        />
      )}
    </section>
  );
}
