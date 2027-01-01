import React, { useMemo, useState } from 'react';
import { formatCurrencyShortBRL } from '../../game/simulationLoop';
import {
  projectCalendarRows,
  projectStandingsAnalytics,
  type CalendarTableRow,
  type EnrichedStandingRow,
} from '../../game/tableProjections';
import type { Club, GameState, MatchFixture } from '../../game/types';
import { useResponsiveTable } from '../../hooks/useResponsiveTable';
import { filterRowsWithPredicates } from '../../hooks/useTableFiltering';
import { useTableSorting, type SortValue } from '../../hooks/useTableSorting';
import { DataTable, type DataTableColumn } from '../data/DataTable';
import { FilterChip } from '../data/FilterChip';
import { TableToolbar } from '../data/TableToolbar';
import { ClubCrest } from './ClubCrest';

export function EnrichedStandingsAnalyticsPanel({
  state,
  competitionId,
  competitionTitle,
  userClubId,
}: {
  state: GameState;
  competitionId: string;
  competitionTitle: string;
  userClubId: string;
}) {
  const responsive = useResponsiveTable();
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<'ALL' | 'TOP' | 'MID' | 'RELEGATION'>('ALL');

  const rows = useMemo(
    () => projectStandingsAnalytics(state, competitionId),
    [state, competitionId]
  );

  const filtered = useMemo(
    () =>
      filterRowsWithPredicates(
        rows,
        search,
        (r) => `${r.clubName} ${r.shortName} ${r.zoneLabel}`,
        [
          (r) => {
            if (zoneFilter === 'ALL') return true;
            if (zoneFilter === 'TOP') {
              return r.zoneLabel.includes('Líder') || r.zoneLabel.includes('G-4') || r.zoneLabel.includes('Acesso');
            }
            if (zoneFilter === 'RELEGATION') {
              return r.zoneLabel.includes('Z-4') || r.zoneLabel.includes('Rebaixamento');
            }
            return r.zoneLabel.includes('Meio');
          },
        ]
      ),
    [rows, search, zoneFilter]
  );

  const accessors = useMemo<Record<string, (r: EnrichedStandingRow) => SortValue>>(
    () => ({
      rank: (r) => r.rank,
      clubName: (r) => r.clubName,
      points: (r) => r.points,
      played: (r) => r.played,
      won: (r) => r.won,
      gd: (r) => r.goalDiff,
      xgFor: (r) => r.xgFor,
      xgAgainst: (r) => r.xgAgainst,
      squadValue: (r) => r.squadValue,
      expectedRank: (r) => r.expectedRank,
      zone: (r) => r.zoneLabel,
      nextThree: (r) =>
        r.nextThreeDifficulty === 'Difícil'
          ? 3
          : r.nextThreeDifficulty === 'Médio'
            ? 2
            : r.nextThreeDifficulty === 'Fácil'
              ? 1
              : null,
      remainingGames: (r) => r.remainingGames,
    }),
    []
  );

  const { sort, toggleSort, sortedRows } = useTableSorting(filtered, accessors, {
    columnId: 'rank',
    direction: 'asc',
  });

  const columns = useMemo<DataTableColumn<EnrichedStandingRow>[]>(
    () => [
      {
        id: 'rank',
        label: '#',
        essential: true,
        align: 'center',
        defaultSortDir: 'asc',
        render: (r) => (
          <span className="tabular-nums font-bold text-[#FFC53D]">{r.rank}º</span>
        ),
      },
      {
        id: 'clubName',
        label: 'Clube',
        sticky: true,
        essential: true,
        defaultSortDir: 'asc',
        render: (r) => (
          <span
            className={
              r.clubId === userClubId
                ? 'font-bold text-[#36D399]'
                : 'font-semibold text-white'
            }
          >
            {r.clubName} {r.clubId === userClubId ? '★' : ''}
          </span>
        ),
      },
      {
        id: 'points',
        label: 'Pts',
        essential: true,
        align: 'right',
        render: (r) => <span className="tabular-nums font-bold text-white">{r.points}</span>,
      },
      {
        id: 'played',
        label: 'J',
        essential: true,
        align: 'right',
        render: (r) => <span className="tabular-nums text-[#9EB2C9]">{r.played}</span>,
      },
      {
        id: 'won',
        label: 'V',
        essential: false,
        align: 'right',
        render: (r) => <span className="tabular-nums">{r.won}</span>,
      },
      {
        id: 'gd',
        label: 'SG',
        essential: true,
        align: 'right',
        render: (r) => (
          <span
            className={`tabular-nums ${
              r.goalDiff > 0
                ? 'text-[#36D399]'
                : r.goalDiff < 0
                  ? 'text-[#F87171]'
                  : 'text-[#9EB2C9]'
            }`}
          >
            {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
          </span>
        ),
      },
      {
        id: 'xgFor',
        label: 'xG',
        essential: true,
        align: 'right',
        render: (r) => (
          <span className="tabular-nums text-[#6CC4F5]">
            {r.xgFor !== null ? r.xgFor.toFixed(1) : 'N/D'}
          </span>
        ),
      },
      {
        id: 'xgAgainst',
        label: 'xGA',
        essential: false,
        align: 'right',
        render: (r) => (
          <span className="tabular-nums text-[#C6D4E5]">
            {r.xgAgainst !== null ? r.xgAgainst.toFixed(1) : 'N/D'}
          </span>
        ),
      },
      {
        id: 'squadValue',
        label: 'Valor Elenco',
        essential: false,
        align: 'right',
        render: (r) => (
          <span className="tabular-nums text-[#C6D4E5]">
            {formatCurrencyShortBRL(r.squadValue)}
          </span>
        ),
      },
      {
        id: 'expectedRank',
        label: 'Pos. Esp.',
        essential: false,
        align: 'right',
        defaultSortDir: 'asc',
        headerTitle: 'Posição esperada pelo valor de mercado do elenco',
        render: (r) => {
          const delta = r.expectedRank - r.rank;
          return (
            <span className="tabular-nums">
              {r.expectedRank}º{' '}
              {r.played > 0 && delta >= 3 && <span className="text-[#36D399]">(▲{delta})</span>}
              {r.played > 0 && delta <= -3 && <span className="text-[#F87171]">(▼{Math.abs(delta)})</span>}
            </span>
          );
        },
      },
      {
        id: 'zone',
        label: 'Zona',
        essential: true,
        defaultSortDir: 'asc',
        render: (r) => (
          <span
            className={`text-[11px] font-semibold ${
              r.zoneLabel.includes('Z-4') || r.zoneLabel.includes('Rebaixamento')
                ? 'text-[#F87171]'
                : r.zoneLabel.includes('Líder') || r.zoneLabel.includes('G-4') || r.zoneLabel.includes('Acesso')
                  ? 'text-[#36D399]'
                  : 'text-[#9EB2C9]'
            }`}
          >
            {r.zoneLabel}
          </span>
        ),
      },
      {
        id: 'nextThree',
        label: 'Próx. 3',
        essential: false,
        render: (r) => (
          <span
            className={
              r.nextThreeDifficulty === 'Difícil'
                ? 'font-semibold text-[#F87171]'
                : r.nextThreeDifficulty === 'Fácil'
                  ? 'font-semibold text-[#36D399]'
                  : 'text-[#FFC53D]'
            }
          >
            {r.nextThreeDifficulty}
          </span>
        ),
      },
      {
        id: 'remainingGames',
        label: 'Restam',
        essential: false,
        align: 'right',
        render: (r) => <span className="tabular-nums text-[#9EB2C9]">{r.remainingGames}j</span>,
      },
    ],
    [userClubId]
  );

  return (
    <section
      aria-label="Classificação Avançada com xG, Valor de Elenco e Dificuldade"
      className="stadium-panel space-y-2.5 p-3 sm:p-4"
    >
      <div>
        <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-[#6CC4F5]">
          Classificação Analítica · {competitionTitle}
        </h2>
        <p className="text-xs text-[#9EB2C9]">
          Compare desempenho real (Pts, SG) contra xG/xGA, valor de elenco, posição esperada e sequência futura
        </p>
      </div>

      <TableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filtrar clube na tabela..."
        totalCount={rows.length}
        filteredCount={sortedRows.length}
      >
        {(
          [
            ['ALL', 'Todos'],
            ['TOP', 'G-4 / Acesso'],
            ['MID', 'Meio de tabela'],
            ['RELEGATION', 'Z-4'],
          ] as const
        ).map(([id, label]) => (
          <FilterChip
            key={id}
            label={label}
            active={zoneFilter === id}
            onClick={() => setZoneFilter(id)}
          />
        ))}
      </TableToolbar>

      <DataTable
        ariaLabel="Tabela analítica de classificação"
        rows={sortedRows}
        columns={columns}
        getRowId={(r) => r.clubId}
        sort={sort}
        onToggleSort={toggleSort}
        densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
        compact={responsive.isLandscapeMobile}
        maxHeightClass="max-h-[460px]"
        emptyTitle="Nenhum clube corresponde ao filtro"
        emptyDescription="Limpe a busca ou altere o filtro de zona."
      />
    </section>
  );
}

export function CalendarCongestionTable({
  state,
  userClubId,
}: {
  state: GameState;
  userClubId: string;
}) {
  const responsive = useResponsiveTable();
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'UPCOMING' | 'PLAYED' | 'ALL'>('UPCOMING');
  const [venueFilter, setVenueFilter] = useState<'ALL' | 'Casa' | 'Fora'>('ALL');
  const [onlyCongested, setOnlyCongested] = useState(false);

  const rows = useMemo(() => projectCalendarRows(state, userClubId), [state, userClubId]);

  const { clubByShort, clubByName, fixtureOpponentById } = useMemo(() => {
    const byId = new Map<string, Club>();
    const byShort = new Map<string, Club>();
    const byName = new Map<string, Club>();
    for (const club of state.clubs) {
      byId.set(club.id, club);
      byShort.set(club.shortName.toUpperCase(), club);
      byName.set(club.name.toLowerCase(), club);
    }
    const oppByFixture = new Map<string, Club>();
    const registerFix = (fixture: MatchFixture) => {
      if (fixture.homeClubId !== userClubId && fixture.awayClubId !== userClubId) return;
      const oppId = fixture.homeClubId === userClubId ? fixture.awayClubId : fixture.homeClubId;
      const opp = byId.get(oppId);
      if (opp) oppByFixture.set(fixture.id, opp);
    };
    for (const comp of state.competitions ?? []) {
      for (const fixture of comp.fixtures) registerFix(fixture);
    }
    for (const fixture of state.fixtures) registerFix(fixture);
    return {
      clubByShort: byShort,
      clubByName: byName,
      fixtureOpponentById: oppByFixture,
    };
  }, [state.clubs, state.competitions, state.fixtures, userClubId]);

  const filtered = useMemo(
    () =>
      filterRowsWithPredicates(
        rows,
        search,
        (r) => `${r.opponentName} ${r.opponentShort} ${r.competitionLabel} ${r.dateLabel}`,
        [
          (r) => (scope === 'UPCOMING' ? !r.played : scope === 'PLAYED' ? r.played : true),
          (r) => venueFilter === 'ALL' || r.venue === venueFilter,
          (r) => !onlyCongested || r.rotationNeed !== 'Baixa',
        ]
      ),
    [rows, search, scope, venueFilter, onlyCongested]
  );

  const accessors = useMemo<Record<string, (r: CalendarTableRow) => SortValue>>(
    () => ({
      day: (r) => r.day,
      comp: (r) => r.competitionLabel,
      opponentName: (r) => r.opponentName,
      venue: (r) => r.venue,
      restDays: (r) => r.restDays,
      difficulty: (r) => (r.difficulty === 'Difícil' ? 3 : r.difficulty === 'Médio' ? 2 : 1),
      conflict: (r) =>
        r.conflictLabel.includes('Conflito') ? 3 : r.conflictLabel.includes('Maratona') ? 2 : 1,
      rotationNeed: (r) => (r.rotationNeed === 'Alta' ? 3 : r.rotationNeed === 'Moderada' ? 2 : 1),
      status: (r) => r.statusLabel,
    }),
    []
  );

  const { sort, toggleSort, sortedRows } = useTableSorting(filtered, accessors, {
    columnId: 'day',
    direction: 'asc',
  });

  const columns = useMemo<DataTableColumn<CalendarTableRow>[]>(
    () => [
      {
        id: 'day',
        label: 'Data',
        sticky: true,
        essential: true,
        defaultSortDir: 'asc',
        render: (r) => <span className="tabular-nums text-[#C6D4E5]">{r.dateLabel}</span>,
      },
      {
        id: 'comp',
        label: 'Competição',
        essential: true,
        defaultSortDir: 'asc',
        render: (r) => <span className="text-[#6CC4F5] font-semibold">{r.competitionLabel}</span>,
      },
      {
        id: 'opponentName',
        label: 'Adversário',
        essential: true,
        defaultSortDir: 'asc',
        render: (r) => {
          const oppClub =
            fixtureOpponentById.get(r.fixtureId) ??
            clubByName.get(r.opponentName.toLowerCase()) ??
            clubByShort.get(r.opponentShort.toUpperCase());
          return (
            <span className="inline-flex items-center gap-2 font-semibold text-white">
              {oppClub && (
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center [&_svg]:h-5 [&_svg]:w-5">
                  <ClubCrest
                    shortName={oppClub.shortName}
                    colors={oppClub.colors}
                    pattern={oppClub.badgePattern}
                    shape={oppClub.badgeShape}
                    tier={oppClub.tier}
                    size="xs"
                  />
                </span>
              )}
              <span>{r.opponentName}</span>
            </span>
          );
        },
      },
      {
        id: 'venue',
        label: 'Mando',
        essential: true,
        align: 'center',
        defaultSortDir: 'asc',
        render: (r) => (
          <span
            className={`font-semibold ${
              r.venue === 'Casa' ? 'text-[#36D399]' : 'text-[#FFC53D]'
            }`}
          >
            {r.venue}
          </span>
        ),
      },
      {
        id: 'restDays',
        label: 'Descanso',
        essential: true,
        align: 'right',
        defaultSortDir: 'asc',
        render: (r) => (
          <span
            className={`tabular-nums ${
              r.restDays !== null && r.restDays <= 3
                ? 'font-bold text-[#F87171]'
                : 'text-[#C6D4E5]'
            }`}
          >
            {r.restDays !== null ? `${r.restDays}d` : 'N/D'}
          </span>
        ),
      },
      {
        id: 'difficulty',
        label: 'Dificuldade',
        essential: false,
        render: (r) => (
          <span
            className={
              r.difficulty === 'Difícil'
                ? 'font-semibold text-[#F87171]'
                : r.difficulty === 'Fácil'
                  ? 'font-semibold text-[#36D399]'
                  : 'text-[#FFC53D]'
            }
          >
            {r.difficulty}
          </span>
        ),
      },
      {
        id: 'conflict',
        label: 'Conflito / Sequência',
        essential: false,
        render: (r) => (
          <span
            className={
              r.conflictLabel.includes('Conflito')
                ? 'font-bold text-[#F87171]'
                : r.conflictLabel.includes('Maratona')
                  ? 'text-[#FFC53D]'
                  : 'text-[#9EB2C9]'
            }
          >
            {r.conflictLabel}
          </span>
        ),
      },
      {
        id: 'rotationNeed',
        label: 'Rodízio',
        essential: true,
        render: (r) => (
          <span
            className={`font-bold ${
              r.rotationNeed === 'Alta'
                ? 'text-[#F87171]'
                : r.rotationNeed === 'Moderada'
                  ? 'text-[#FFC53D]'
                  : 'text-[#36D399]'
            }`}
          >
            {r.rotationNeed}
          </span>
        ),
      },
      {
        id: 'status',
        label: 'Situação',
        essential: true,
        align: 'right',
        defaultSortDir: 'asc',
        render: (r) => <span className="tabular-nums font-bold text-white">{r.statusLabel}</span>,
      },
    ],
    [clubByName, clubByShort, fixtureOpponentById]
  );

  return (
    <section
      aria-label="Calendário de Jogos, Descanso e Maratona"
      className="stadium-panel space-y-2.5 p-3 sm:p-4"
    >
      <div>
        <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-[#FFC53D]">
          Calendário, Descanso e Necessidade de Rodízio
        </h2>
        <p className="text-xs text-[#9EB2C9]">
          Identifique janelas curtas de descanso, conflitos de data e momentos ideais para rodar o elenco
        </p>
      </div>

      <TableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filtrar adversário ou competição..."
        totalCount={rows.length}
        filteredCount={sortedRows.length}
      >
        {(
          [
            ['UPCOMING', 'Próximos'],
            ['PLAYED', 'Disputados'],
            ['ALL', 'Todos'],
          ] as const
        ).map(([id, label]) => (
          <FilterChip key={id} label={label} active={scope === id} onClick={() => setScope(id)} />
        ))}
        <FilterChip
          label="Casa"
          active={venueFilter === 'Casa'}
          onClick={() => setVenueFilter(venueFilter === 'Casa' ? 'ALL' : 'Casa')}
        />
        <FilterChip
          label="Fora"
          active={venueFilter === 'Fora'}
          onClick={() => setVenueFilter(venueFilter === 'Fora' ? 'ALL' : 'Fora')}
        />
        <FilterChip
          label="Maratona / Rodízio"
          active={onlyCongested}
          onClick={() => setOnlyCongested((v) => !v)}
        />
      </TableToolbar>

      <DataTable
        ariaLabel="Tabela de calendário e congestionamento de jogos"
        rows={sortedRows}
        columns={columns}
        getRowId={(r) => r.fixtureId}
        sort={sort}
        onToggleSort={toggleSort}
        densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
        compact={responsive.isLandscapeMobile}
        maxHeightClass="max-h-[420px]"
        emptyTitle="Nenhum jogo encontrado neste filtro"
        emptyDescription="Troque entre Próximos, Disputados ou Todos para ver a agenda completa."
      />
    </section>
  );
}
