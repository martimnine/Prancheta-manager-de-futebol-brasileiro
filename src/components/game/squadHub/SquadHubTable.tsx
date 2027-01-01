import { useEffect, useRef } from 'react';
import {
  MedicalCrossIcon,
  ScoutGlassIcon,
  SocialFeedIcon,
} from '../PranchetaIcons';
import { FormIndicator, MoraleFaceIcon } from './StatusIcons';
import {
  getOvrColorClass,
  type SortDirection,
  type SquadHubFilterMode,
  type SquadHubPlayerRow,
  type SquadHubSortKey,
} from './squadHubAdapter';

export interface SquadHubTableProps {
  rows: SquadHubPlayerRow[];
  selectedId: string;
  onSelectPlayer: (playerId: string) => void;
  sortKey: SquadHubSortKey;
  sortDirection: SortDirection;
  onSort: (key: SquadHubSortKey) => void;
  filter: SquadHubFilterMode;
  onFilterChange: (next: SquadHubFilterMode) => void;
  search: string;
  onSearchChange: (next: string) => void;
  clubPrimary: string;
  clubSecondary: string;
  counts: {
    all: number;
    starters: number;
    expiring: number;
    injuredOrSuspended: number;
    negotiable: number;
    youth: number;
    gk: number;
    def: number;
    mid: number;
    fwd: number;
  };
}

interface SortColumnDef {
  key: SquadHubSortKey;
  label: string;
  align: 'left' | 'center';
  visibilityClass?: string;
}

const COLUMNS: SortColumnDef[] = [
  { key: 'number', label: 'Nº', align: 'center' },
  { key: 'position', label: 'Pos', align: 'left' },
  { key: 'name', label: 'Atleta', align: 'left' },
  { key: 'age', label: 'Idade', align: 'center', visibilityClass: 'hidden xl:flex' },
  { key: 'overall', label: 'GER', align: 'center' },
  { key: 'role', label: 'Papel', align: 'center', visibilityClass: 'hidden sm:flex' },
  { key: 'form', label: 'Forma', align: 'center', visibilityClass: 'hidden sm:flex' },
  { key: 'morale', label: 'Moral', align: 'center' },
];

export function SquadHubTable({
  rows,
  selectedId,
  onSelectPlayer,
  sortKey,
  sortDirection,
  onSort,
  filter,
  onFilterChange,
  search,
  onSearchChange,
  clubPrimary,
  clubSecondary,
  counts,
}: SquadHubTableProps) {
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const activeEl = rowRefs.current[selectedId];
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedId]);

  const quickFilters: Array<{ id: SquadHubFilterMode; label: string; count?: number }> = [
    { id: 'ALL', label: 'Todos' },
    { id: 'GK', label: 'GOL' },
    { id: 'DEF', label: 'DEF' },
    { id: 'MID', label: 'MEI' },
    { id: 'FWD', label: 'ATA' },
    { id: 'STARTERS', label: 'Titulares' },
    { id: 'EXPIRING', label: 'Contratos', count: counts.expiring },
    { id: 'INJURED', label: 'DM/Susp.', count: counts.injuredOrSuspended },
    { id: 'YOUTH', label: 'Promessas' },
  ];

  return (
    <section
      aria-label="Lista de atletas do elenco"
      className="flex max-h-[380px] min-h-0 w-full shrink-0 flex-col overflow-hidden rounded-[12px] border border-white/[0.08] bg-[#161917]/92 sm:max-h-[440px] lg:max-h-none lg:w-[46%] xl:w-[46%]"
    >
      {/* Barra ultra-discreta interna para busca e filtro rápido */}
      <div className="flex shrink-0 items-center gap-2 border-b border-white/[0.06] px-3 py-2">
        <div className="relative w-32 shrink-0 sm:w-36">
          <ScoutGlassIcon
            className="pointer-events-none absolute top-2 left-2.5 h-3 w-3 text-[#8d9199]"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar..."
            aria-label="Buscar atleta no elenco"
            className="focus-ring h-7 w-full rounded-[8px] border border-white/[0.07] bg-white/[0.03] pr-2 pl-7 text-[11.5px] text-white placeholder:text-[#7e828a]"
          />
        </div>

        <nav
          aria-label="Filtros rápidos do elenco"
          className="no-scrollbar flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto"
        >
          {quickFilters.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onFilterChange(active && item.id !== 'ALL' ? 'ALL' : item.id)}
                className={`focus-ring inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] px-2 text-[11px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#121316] font-semibold'
                    : 'bg-white/[0.03] text-[#9a9ea6] font-medium hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`tabular-nums text-[10px] ${
                      active ? 'text-[#121316]/75' : 'text-[#ebb222]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Cabeçalhos Ordenáveis — fiéis ao SquadTable.tsx */}
      <div className="grid shrink-0 grid-cols-[34px_42px_minmax(100px,1fr)_44px_46px] items-center border-b border-white/[0.08] px-3 py-2.5 sm:grid-cols-[40px_50px_minmax(120px,1.4fr)_50px_96px_44px_50px] sm:px-3.5 xl:grid-cols-[38px_46px_minmax(115px,1.35fr)_42px_48px_94px_44px_48px]">
        {COLUMNS.map((col) => {
          const isSorted = sortKey === col.key;
          return (
            <button
              key={col.key}
              type="button"
              onClick={() => onSort(col.key)}
              aria-sort={
                isSorted ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'
              }
              className={`${col.visibilityClass ?? 'flex'} items-center gap-1 text-[12px] font-medium transition-colors cursor-pointer select-none ${
                col.align === 'center' ? 'justify-center' : 'justify-start'
              } ${isSorted ? 'text-white' : 'text-[#a8abb3] hover:text-white'}`}
            >
              <span>{col.label}</span>
              {isSorted && (
                <span className="text-[9px] leading-none text-white" aria-hidden="true">
                  {sortDirection === 'asc' ? '▲' : '▼'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Linhas dos Atletas — Linha selecionada BRANCA SÓLIDA idêntica ao protótipo */}
      <div
        className="no-scrollbar flex-1 overflow-y-auto px-2 py-1.5"
        role="listbox"
        aria-label="Atletas"
      >
        {rows.length === 0 ? (
          <div className="px-4 py-10 text-center text-[12.5px] text-[#9b9fa7]">
            Nenhum atleta encontrado.{' '}
            <button
              type="button"
              onClick={() => {
                onFilterChange('ALL');
                onSearchChange('');
              }}
              className="font-semibold text-white underline"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          rows.map((row, index) => {
            const p = row.player;
            const isSelected = p.id === selectedId;
            const nextIsSelected = rows[index + 1]?.player.id === selectedId;

            return (
              <div key={p.id} className="relative">
                <button
                  ref={(el) => {
                    rowRefs.current[p.id] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-player-id={p.id}
                  onClick={() => onSelectPlayer(p.id)}
                  className={`grid h-[48px] w-full cursor-pointer grid-cols-[34px_42px_minmax(100px,1fr)_44px_46px] items-center px-1.5 text-left transition-colors sm:grid-cols-[40px_50px_minmax(120px,1.4fr)_50px_96px_44px_50px] xl:grid-cols-[38px_46px_minmax(115px,1.35fr)_42px_48px_94px_44px_48px] ${
                    isSelected
                      ? 'rounded-[10px] bg-white text-[#121316] shadow-[0_6px_18px_rgba(0,0,0,0.45)]'
                      : 'rounded-[8px] text-[#eceef2] hover:bg-white/[0.045]'
                  }`}
                >
                  {/* Nº */}
                  <span
                    className={`text-center text-[12.5px] tabular-nums ${
                      isSelected ? 'font-semibold text-[#121316]' : 'text-[#d4d7de]'
                    }`}
                  >
                    {row.shirtNumber}
                  </span>

                  {/* Pos */}
                  <span
                    className={`text-[12.5px] tracking-wide ${
                      isSelected ? 'font-semibold text-[#121316]' : 'font-medium text-[#d4d7de]'
                    }`}
                  >
                    {row.positionLabel}
                  </span>

                  {/* Atleta (limpo, sem foto/avatar 2D) */}
                  <div className="flex min-w-0 items-center gap-1.5 pr-2">
                    <span
                      className={`truncate text-[13px] ${
                        isSelected ? 'font-semibold text-[#121316]' : 'font-medium text-[#f1f3f6]'
                      }`}
                    >
                      {p.shortName}
                    </span>
                    {row.isCaptain && (
                      <span
                        title="Capitão"
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] text-[9.5px] font-bold ${
                          isSelected
                            ? 'bg-[#121316] text-[#f7cf5b]'
                            : 'bg-[#ebb222]/20 text-[#f7cf5b]'
                        }`}
                      >
                        C
                      </span>
                    )}
                    {p.injuredDays > 0 && (
                      <span
                        title={`Lesionado (${p.injuredDays}d)`}
                        className={isSelected ? 'text-[#b91c1c]' : 'text-[#ef5b5b]'}
                      >
                        <MedicalCrossIcon className="h-3 w-3 shrink-0" aria-hidden />
                      </span>
                    )}
                    {p.suspensionMatches > 0 && (
                      <span
                        title={`Suspenso (${p.suspensionMatches}j)`}
                        className={`inline-block h-2.5 w-2 shrink-0 rounded-[1px] ${
                          isSelected ? 'bg-[#b45309]' : 'bg-[#ebb222]'
                        }`}
                      />
                    )}
                    {row.openConversationsCount > 0 && (
                      <span
                        title="Conversa pendente"
                        className={isSelected ? 'text-[#0369a1]' : 'text-[#38bdf8]'}
                      >
                        <SocialFeedIcon className="h-3 w-3 shrink-0" aria-hidden />
                      </span>
                    )}
                  </div>

                  {/* Idade (xl+) */}
                  <span
                    className={`hidden text-center text-[12px] tabular-nums xl:block ${
                      isSelected ? 'font-semibold text-[#121316]' : 'text-[#b8bcc4]'
                    }`}
                  >
                    {p.age}
                  </span>

                  {/* OVR */}
                  <span
                    className={`text-center text-[13px] font-bold tabular-nums ${getOvrColorClass(
                      p.overall,
                      isSelected
                    )}`}
                  >
                    {p.overall}
                  </span>

                  {/* Papel */}
                  <span
                    className={`hidden truncate text-center text-[11.5px] sm:block ${
                      isSelected ? 'font-medium text-[#121316]' : 'text-[#d2d5dc]'
                    }`}
                  >
                    {row.rolePt}
                  </span>

                  {/* Forma */}
                  <div className="hidden items-center justify-center sm:flex">
                    <FormIndicator trend={row.formTrend} isSelected={isSelected} />
                  </div>

                  {/* Moral */}
                  <div className="flex items-center justify-center">
                    <MoraleFaceIcon morale={row.moraleLevelPt} size="sm" />
                  </div>
                </button>

                {!isSelected && !nextIsSelected && index < rows.length - 1 && (
                  <div className="mx-2 border-b border-white/[0.07]" />
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
