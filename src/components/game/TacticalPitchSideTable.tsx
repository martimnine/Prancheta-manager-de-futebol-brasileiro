import React, { useMemo } from 'react';
import { projectTacticalPitchRows, type TacticalPitchRow } from '../../game/tableProjections';
import type { Club } from '../../game/types';
import { useResponsiveTable } from '../../hooks/useResponsiveTable';
import { DataTable, type DataTableColumn } from '../data/DataTable';

export interface TacticalPitchSideTableProps {
  club: Club;
  selectedSlotIndex?: number | null;
  onSelectSlot?: (slotIndex: number) => void;
}

export function TacticalPitchSideTable({
  club,
  selectedSlotIndex = null,
  onSelectSlot,
}: TacticalPitchSideTableProps) {
  const responsive = useResponsiveTable();
  const rows = useMemo(() => projectTacticalPitchRows(club), [club]);

  const familiarityCounts = useMemo(() => {
    let natural = 0;
    let trained = 0;
    let improvised = 0;
    let incompatible = 0;
    for (const r of rows) {
      if (r.familiarityKind === 'Natural') natural += 1;
      else if (r.familiarityKind === 'Treinada') trained += 1;
      else if (r.familiarityKind === 'Improvisação') improvised += 1;
      else incompatible += 1;
    }
    return { natural, trained, improvised, incompatible };
  }, [rows]);

  const columns = useMemo<DataTableColumn<TacticalPitchRow>[]>(
    () => [
      {
        id: 'player',
        label: 'Titular',
        sticky: true,
        essential: true,
        sortable: false,
        render: (r) => (
          <div>
            <span className="font-semibold text-white">{r.playerName}</span>{' '}
            <span className="tabular-nums text-[10px] text-[#6CC4F5]">({r.slotPositionLabel})</span>
          </div>
        ),
      },
      {
        id: 'role',
        label: 'Função',
        essential: false,
        sortable: false,
        render: (r) => <span className="capitalize text-[#C6D4E5]">{r.roleLabel}</span>,
      },
      {
        id: 'roleRating',
        label: 'Nota Função',
        shortLabel: 'NF',
        essential: true,
        align: 'right',
        sortable: false,
        render: (r) => <span className="tabular-nums font-bold text-white">{r.roleRating}</span>,
      },
      {
        id: 'stamina',
        label: 'Cond.',
        essential: true,
        align: 'right',
        sortable: false,
        render: (r) => (
          <span className={r.stamina >= 80 ? 'text-[#36D399]' : r.stamina < 65 ? 'text-[#F87171]' : 'text-[#FFC53D]'}>
            {r.stamina}%
          </span>
        ),
      },
      {
        id: 'familiarity',
        label: 'Familiaridade',
        essential: true,
        sortable: false,
        render: (r) => (
          <span
            className={`font-semibold ${
              r.familiarityKind === 'Natural'
                ? 'text-[#36D399]'
                : r.familiarityKind === 'Treinada'
                  ? 'text-[#6CC4F5]'
                  : r.familiarityKind === 'Improvisação'
                    ? 'text-[#FFC53D]'
                    : 'text-[#F87171]'
            }`}
          >
            {r.familiarityKind}
          </span>
        ),
      },
      {
        id: 'fatigueRisk',
        label: 'Fadiga',
        essential: false,
        sortable: false,
        render: (r) => (
          <span className={r.fatigueRisk === 'Alto' ? 'text-[#F87171]' : r.fatigueRisk === 'Moderado' ? 'text-[#FFC53D]' : 'text-[#36D399]'}>
            {r.fatigueRisk}
          </span>
        ),
      },
      {
        id: 'def',
        label: 'Cob. Def',
        essential: false,
        align: 'right',
        sortable: false,
        render: (r) => <span className="tabular-nums text-[#C6D4E5]">{r.defensiveCoverage}</span>,
      },
      {
        id: 'off',
        label: 'Cont. Of',
        essential: false,
        align: 'right',
        sortable: false,
        render: (r) => <span className="tabular-nums text-[#C6D4E5]">{r.offensiveContribution}</span>,
      },
      {
        id: 'chem',
        label: 'Química',
        essential: true,
        align: 'right',
        sortable: false,
        render: (r) => <span className="tabular-nums text-[#6CC4F5]">{r.chemistryScore}</span>,
      },
      {
        id: 'impact',
        label: 'Impacto no Setor',
        essential: false,
        sortable: false,
        render: (r) => <span className="text-[#9EB2C9]">{r.sectorImpact}</span>,
      },
    ],
    []
  );

  return (
    <section
      aria-label="Tabela Lateral de Dados da Prancheta"
      className="stadium-panel space-y-2 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-xs font-bold uppercase tracking-wide text-[#6CC4F5] sm:text-sm">
            Leitura em Tempo Real dos 11 em Campo ({club.formation})
          </h3>
          <p className="text-[11px] text-[#9EB2C9]">
            Atualiza ao vivo ao arrastar ou trocar atletas na prancheta
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
          <span className="text-[#36D399]">Natural: <strong>{familiarityCounts.natural}</strong></span>
          <span className="text-[#6CC4F5]">Treinada: <strong>{familiarityCounts.trained}</strong></span>
          <span className="text-[#FFC53D]">Improv.: <strong>{familiarityCounts.improvised}</strong></span>
          <span className="text-[#F87171]">Incomp.: <strong>{familiarityCounts.incompatible}</strong></span>
        </div>
      </div>

      <DataTable
        ariaLabel="Tabela compacta dos 11 titulares na prancheta"
        rows={rows}
        columns={columns}
        getRowId={(r) => String(r.slotIndex)}
        selectedRowId={selectedSlotIndex !== null ? String(selectedSlotIndex) : null}
        onSelectRow={onSelectSlot ? (r) => onSelectSlot(r.slotIndex) : undefined}
        densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
        compact
        maxHeightClass="max-h-[340px]"
      />
    </section>
  );
}
