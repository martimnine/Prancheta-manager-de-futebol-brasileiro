import React, { useEffect, useRef, useState } from 'react';
import { SwapNodesIcon } from '../../components/game/PranchetaIcons';
import type { FormationDefinition, LineSector, PranchetaPlayer } from '../types';

interface SquadRosterStripProps {
  formation: FormationDefinition;
  starters: PranchetaPlayer[];
  bench: PranchetaPlayer[];
  selectedPlayerId: string;
  captainId: string;
  swapMode: boolean;
  swapSourceId: string | null;
  draggingPlayerId: string | null;
  hoverDropPlayerId: string | null;
  onSelectPlayer: (player: PranchetaPlayer) => void;
  onQuickSwapStart: (player: PranchetaPlayer) => void;
  onStartRosterDrag: (
    player: PranchetaPlayer,
    starterIndex: number | null,
    e: React.PointerEvent<HTMLDivElement>,
  ) => void;
}

type RosterFilter = 'all' | 'starters' | 'bench';

/**
 * Grade compartilhada entre cabeçalho e linhas de atleta para garantir
 * alinhamento vertical exato ao pixel em todas as larguras.
 */
const ROSTER_GRID_COLS =
  'grid grid-cols-[54px_minmax(0,1fr)_56px_58px_112px_62px_36px] items-center gap-2';

const POS_COLOR: Record<LineSector, string> = {
  GK: 'bg-[#B45309] text-white',
  DEF: 'bg-[#1D6FA5] text-white',
  MEI: 'bg-[#1E7A4C] text-white',
  ATQ: 'bg-[#B83227] text-white',
};

const DUTY_BADGE: Record<PranchetaPlayer['duty'], string> = {
  ATQ: 'bg-[#FFC53D]/15 text-[#FFC53D] border border-[#FFC53D]/35',
  APO: 'bg-[#22C55E]/15 text-[#4ADE80] border border-[#22C55E]/35',
  DEF: 'bg-white/[0.06] text-zinc-300 border border-white/[0.10]',
};

const SquadRosterStripImpl: React.FC<SquadRosterStripProps> = ({
  formation,
  starters,
  bench,
  selectedPlayerId,
  captainId,
  swapMode,
  swapSourceId,
  draggingPlayerId,
  hoverDropPlayerId,
  onSelectPlayer,
  onQuickSwapStart,
  onStartRosterDrag,
}) => {
  const [filter, setFilter] = useState<RosterFilter>('all');
  type RosterSortCol = 'pos' | 'name' | 'fam' | 'ovr' | 'cond' | 'duty';
  const [sortCol, setSortCol] = useState<RosterSortCol | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const selectedRowRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const toggleSort = (col: RosterSortCol) => {
    if (sortCol === col) {
      if (sortDir === 'desc') {
        setSortDir('asc');
      } else {
        setSortCol(null);
      }
    } else {
      setSortCol(col);
      setSortDir(col === 'name' || col === 'pos' ? 'asc' : 'desc');
    }
  };

  const sortIndicator = (col: RosterSortCol) =>
    sortCol === col ? (sortDir === 'desc' ? ' ▼' : ' ▲') : '';

  const comparePlayers = React.useCallback(
    (a: PranchetaPlayer, b: PranchetaPlayer): number => {
      if (!sortCol) return 0;
      const mul = sortDir === 'desc' ? -1 : 1;
      switch (sortCol) {
        case 'pos':
          return a.position.localeCompare(b.position, 'pt-BR') * mul;
        case 'name':
          return a.name.localeCompare(b.name, 'pt-BR') * mul;
        case 'fam':
          return ((a.familiarity ?? 0) - (b.familiarity ?? 0)) * mul;
        case 'ovr':
          return (a.ovr - b.ovr) * mul;
        case 'cond':
          return (a.condition - b.condition) * mul;
        case 'duty':
          return String(a.duty).localeCompare(String(b.duty), 'pt-BR') * mul;
        default:
          return 0;
      }
    },
    [sortCol, sortDir],
  );

  const sortedStarters = React.useMemo(() => {
    const indexed = starters.map((player, originalIdx) => ({ player, originalIdx }));
    if (!sortCol) return indexed;
    return [...indexed].sort((a, b) => comparePlayers(a.player, b.player));
  }, [starters, sortCol, comparePlayers]);

  const sortedBench = React.useMemo(() => {
    if (!sortCol) return bench;
    return [...bench].sort(comparePlayers);
  }, [bench, sortCol, comparePlayers]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }, [filter]);

  useEffect(() => {
    // Rola SOMENTE o container da lista até o selecionado. Nada de
    // scrollIntoView: ele também rola a página inteira (era o "desce o
    // scroll" ao soltar o jogador, pois o drop muda a seleção).
    const list = listRef.current;
    const row = selectedRowRef.current;
    if (!list || !row) return;
    const listRect = list.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    if (rowRect.top < listRect.top) {
      list.scrollTop -= listRect.top - rowRect.top;
    } else if (rowRect.bottom > listRect.bottom) {
      list.scrollTop += rowRect.bottom - listRect.bottom;
    }
  }, [selectedPlayerId]);

  const getOvrStyle = (ovr: number) =>
    ovr >= 74
      ? 'text-[#4ADE80]'
      : ovr >= 70
        ? 'text-white'
        : 'text-[#FFC53D]';

  const getCondColor = (cond: number) =>
    cond >= 90 ? '#22C55E' : cond >= 80 ? '#84CC16' : '#F59E0B';

  const renderRow = (
    player: PranchetaPlayer,
    slotLabel: string,
    slotSector: LineSector,
    isStarter: boolean,
    starterIndex: number | null,
  ) => {
    const isSelected = player.id === selectedPlayerId;
    const isSwapSource = player.id === swapSourceId;
    const isCaptain = player.id === captainId;
    const isBeingDragged = player.id === draggingPlayerId;
    const isDropHover = player.id === hoverDropPlayerId;

    return (
      <div
        key={player.id}
        ref={isSelected ? selectedRowRef : undefined}
        data-testid={`roster-row-${player.id}`}
        data-roster-player-id={player.id}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          onStartRosterDrag(player, starterIndex, e);
        }}
        onClick={() => onSelectPlayer(player)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectPlayer(player);
          }
        }}
        aria-pressed={isSelected}
        className={`group px-3 py-2 rounded-[3px] ${ROSTER_GRID_COLS} transition-colors touch-none border ${
          isDropHover
            ? 'cursor-grabbing bg-[#2A2312] text-white border-[#FFC53D] ring-1 ring-[#FFC53D]/60'
            : isBeingDragged
              ? 'cursor-grabbing opacity-45 bg-[#1B221E] text-white border-[#22C55E]/60'
              : isSwapSource
                ? 'cursor-grab bg-[#2A2312] text-white border-[#FFC53D]'
                : isSelected
                  ? 'cursor-grab bg-[#1B2A21] text-white border-[#22C55E]/70 ring-1 ring-[#22C55E]/25'
                  : 'cursor-grab bg-[#181D1A] hover:bg-[#1F2622] text-zinc-200 border-white/[0.04] hover:border-white/[0.12]'
        }`}
      >
        {/* Slot / Position Plate */}
        <span
          className={`justify-self-start inline-flex items-center justify-center w-[46px] py-[3px] px-1.5 rounded-[3px] font-display text-[12px] font-bold tracking-wider leading-none whitespace-nowrap ${
            isStarter
              ? POS_COLOR[slotSector]
              : 'bg-white/[0.08] text-zinc-300 border border-white/[0.08]'
          }`}
        >
          {isStarter ? slotLabel : 'RES'}
        </span>

        {/* Player Identity & Role */}
        <div className="min-w-0 flex items-center gap-2">
          <span
            className={`font-semibold text-[13px] truncate ${
              isSelected ? 'text-white' : 'text-zinc-100'
            }`}
          >
            {player.name}
          </span>
          {isCaptain && (
            <span
              title="Capitão"
              className="w-[16px] h-[16px] shrink-0 rounded-[2px] bg-[#FFC53D] text-[#0D110E] font-display text-[11px] font-extrabold inline-flex items-center justify-center leading-none"
            >
              C
            </span>
          )}
          <span
            className={`hidden sm:inline text-[11.5px] truncate ${
              isSelected ? 'text-zinc-300' : 'text-zinc-400'
            }`}
          >
            {player.role}
          </span>
        </div>

        {/* Familiarity */}
        <span
          className={`tabular-nums text-[12px] font-semibold text-right whitespace-nowrap ${
            isStarter
              ? isSelected
                ? 'text-[#4ADE80]'
                : 'text-[#4ADE80]'
              : 'text-zinc-400'
          }`}
        >
          {isStarter ? `${player.familiarity}%` : player.position}
        </span>

        {/* High-Scan OVR */}
        <span
          className={`font-display text-[18px] font-bold tabular-nums text-right leading-none whitespace-nowrap ${
            isSelected ? 'text-white' : getOvrStyle(player.ovr)
          }`}
        >
          {player.ovr}
        </span>

        {/* Condition Bar + % */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex-1 h-[5px] rounded-full bg-black/45 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${player.condition}%`,
                backgroundColor: getCondColor(player.condition),
              }}
            />
          </div>
          <span
            className={`tabular-nums text-[11.5px] font-semibold w-8 text-right whitespace-nowrap ${
              isSelected ? 'text-white' : 'text-zinc-300'
            }`}
          >
            {player.condition}%
          </span>
        </div>

        {/* Duty Tag */}
        <span
          className={`justify-self-center inline-flex items-center justify-center px-1.5 py-[2px] rounded-[3px] tabular-nums text-[10px] font-bold tracking-wider leading-none whitespace-nowrap ${
            DUTY_BADGE[player.duty]
          }`}
        >
          {player.duty}
        </span>

        {/* Quick Swap Action */}
        <button
          type="button"
          aria-label={`Trocar ${player.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onQuickSwapStart(player);
          }}
          className={`justify-self-center w-7 h-7 rounded-[3px] flex items-center justify-center transition-colors cursor-pointer ${
            isSwapSource
              ? 'bg-[#FFC53D] text-[#0D110E]'
              : isSelected
                ? 'bg-white/15 hover:bg-[#FFC53D] text-white hover:text-[#0D110E]'
                : 'bg-white/[0.05] hover:bg-[#FFC53D] text-zinc-400 hover:text-[#0D110E]'
          }`}
        >
          <SwapNodesIcon className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  };

  return (
    <section
      aria-label="Escalação e banco de reservas"
      className="flex-1 min-h-0 flex flex-col px-3 pb-3 pt-1"
    >
      <div className="flex-1 min-h-0 rounded-[4px] bg-[#141816] border border-white/[0.08] flex flex-col overflow-hidden">
        {/* Roster Header & Clean Segmented Filter */}
        <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 shrink-0 bg-[#111513]">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-white">
              Escalação
            </h2>
            <span className="text-[11.5px] tabular-nums text-zinc-400">
              {starters.length} Titulares · {bench.length} Reservas
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden 2xl:inline text-[11px] text-zinc-400">
              {swapMode
                ? 'Clique no 2º atleta para trocar'
                : 'Arraste para o campo ou sobre outro atleta para trocar'}
            </span>
            <div
              role="group"
              aria-label="Filtrar elenco"
              className="flex items-center gap-0.5 p-0.5 rounded-[3px] bg-[#181D1A] border border-white/[0.08]"
            >
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'starters', label: `Titulares (${starters.length})` },
                  { id: 'bench', label: `Banco (${bench.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-[2px] text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-[#FFC53D] text-[#0D110E] font-bold'
                      : 'text-zinc-400 font-semibold hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scrollable Table Wrapper for narrow viewports + Exact Header/Row Alignment */}
        <div className="flex-1 min-h-0 flex flex-col overflow-x-auto">
          <div className="min-w-[520px] flex-1 min-h-0 flex flex-col">
            {/* Column Labels — MESMO padding horizontal efetivo (px-2 + px-3 + border) das linhas */}
            <div className="px-2 bg-[#111513] border-b border-white/[0.08] shrink-0">
              <div
                className={`px-3 py-2 border border-transparent ${ROSTER_GRID_COLS} text-[10px] font-semibold uppercase tracking-[0.09em] text-zinc-400`}
              >
                <button
                  type="button"
                  onClick={() => toggleSort('pos')}
                  className={`text-left uppercase whitespace-nowrap transition-colors hover:text-white cursor-pointer ${
                    sortCol === 'pos' ? 'text-[#FFC53D]' : ''
                  }`}
                >
                  Pos{sortIndicator('pos')}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSort('name')}
                  className={`text-left uppercase whitespace-nowrap transition-colors hover:text-white cursor-pointer ${
                    sortCol === 'name' ? 'text-[#FFC53D]' : ''
                  }`}
                >
                  Atleta e Função{sortIndicator('name')}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSort('fam')}
                  className={`text-right uppercase whitespace-nowrap transition-colors hover:text-white cursor-pointer ${
                    sortCol === 'fam' ? 'text-[#FFC53D]' : ''
                  }`}
                >
                  Fam{sortIndicator('fam')}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSort('ovr')}
                  className={`text-right uppercase whitespace-nowrap transition-colors hover:text-white cursor-pointer ${
                    sortCol === 'ovr' ? 'text-[#FFC53D]' : ''
                  }`}
                >
                  GER{sortIndicator('ovr')}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSort('cond')}
                  className={`text-left uppercase whitespace-nowrap transition-colors hover:text-white cursor-pointer ${
                    sortCol === 'cond' ? 'text-[#FFC53D]' : ''
                  }`}
                >
                  Condição{sortIndicator('cond')}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSort('duty')}
                  className={`text-center uppercase whitespace-nowrap transition-colors hover:text-white cursor-pointer ${
                    sortCol === 'duty' ? 'text-[#FFC53D]' : ''
                  }`}
                >
                  Tarefa{sortIndicator('duty')}
                </button>
                <span className="sr-only">Trocar</span>
              </div>
            </div>

            {/* Scrollable Clean Player Rows */}
            <div
              ref={listRef}
              data-testid="roster-list-scroll"
              className="flex-1 min-h-0 max-h-[480px] xl:max-h-[540px] overflow-y-auto no-scrollbar p-2 space-y-1"
            >
              {(filter === 'all' || filter === 'starters') &&
                sortedStarters.map(({ player, originalIdx }) => {
                  const slot = formation.slots[originalIdx];
                  return renderRow(
                    player,
                    slot?.label ?? player.position,
                    slot?.sector ?? player.sector,
                    true,
                    originalIdx,
                  );
                })}

              {filter === 'all' && (
                <div className="pt-3 pb-1.5 px-3 flex items-center gap-3 text-[10.5px] font-bold uppercase tracking-[0.12em] text-zinc-400">
                  <span className="whitespace-nowrap">
                    Banco de Reservas ({bench.length})
                  </span>
                  <span
                    className="h-px flex-1 bg-white/[0.08]"
                    aria-hidden="true"
                  />
                </div>
              )}

              {(filter === 'all' || filter === 'bench') &&
                sortedBench.map((player) =>
                  renderRow(player, player.position, player.sector, false, null),
                )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// Memo: só re-renderiza quando hover/seleção mudam, não a cada pixel do drag.
export const SquadRosterStrip = React.memo(SquadRosterStripImpl);
