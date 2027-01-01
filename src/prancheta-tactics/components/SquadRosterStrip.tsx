import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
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

const POS_COLOR: Record<LineSector, string> = {
  GK: 'bg-[#B8860B] text-white',
  DEF: 'bg-[#6CC4F5] text-white',
  MEI: 'bg-[#2E7D4F] text-white',
  ATQ: 'bg-[#C0392B] text-white',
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
  const selectedRowRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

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
      ? 'text-[#30E68E]'
      : ovr >= 70
        ? 'text-white'
        : 'text-[#F6C851]';

  const getCondColor = (cond: number) =>
    cond >= 90 ? '#2CE68D' : cond >= 80 ? '#97E63C' : '#F5B82E';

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
        className={`group px-3 py-1.5 rounded-[4px] grid grid-cols-[44px_minmax(0,1fr)_52px_48px_98px_46px_32px] items-center gap-2 transition-colors touch-none ${
          isDropHover
            ? 'cursor-grabbing bg-[#2F250D] text-white ring-1 ring-[#F5C542]'
            : isBeingDragged
              ? 'cursor-grabbing opacity-45 bg-[#11254A] text-white ring-1 ring-[#56C6FF]'
              : isSelected
                ? 'cursor-grab bg-[#1559CE] text-white ring-1 ring-[#FFC53D]'
                : isSwapSource
                  ? 'cursor-grab bg-[#2C240E] text-white ring-1 ring-[#F5C542]'
                  : 'cursor-grab bg-[#0B1426] hover:bg-[#11203D] text-slate-200 border border-transparent hover:border-[#213B68]'
        }`}
      >
        {/* Slot / Position Plate */}
        <span
          className={`inline-flex items-center justify-center py-[2px] px-1.5 rounded-[3px] font-display text-[12px] font-bold tracking-wider leading-none ${
            isStarter
              ? POS_COLOR[slotSector]
              : 'bg-[#172642] text-slate-300'
          }`}
        >
          {isStarter ? slotLabel : 'RES'}
        </span>

        {/* Player Identity & Role */}
        <div className="min-w-0 flex items-center gap-2">
          <span
            className={`font-semibold text-[13px] truncate ${
              isSelected ? 'text-white' : 'text-slate-100'
            }`}
          >
            {player.name}
          </span>
          {isCaptain && (
            <span
              title="Capitão"
              className="w-[16px] h-[16px] shrink-0 rounded-[3px] bg-[#F5C238] text-[#1A1202] font-display text-[11px] font-extrabold inline-flex items-center justify-center leading-none"
            >
              C
            </span>
          )}
          <span
            className={`hidden sm:inline text-[11px] truncate ${
              isSelected ? 'text-sky-100' : 'text-slate-400'
            }`}
          >
            {player.role}
          </span>
        </div>

        {/* Familiarity */}
        <span
          className={`font-mono-tabular text-[11.5px] font-semibold text-right ${
            isSelected ? 'text-sky-100' : 'text-[#30E68E]'
          }`}
        >
          {isStarter ? `${player.familiarity}%` : player.position}
        </span>

        {/* High-Scan OVR */}
        <span
          className={`font-display text-[18px] font-bold tabular-nums text-right leading-none ${
            isSelected ? 'text-white' : getOvrStyle(player.ovr)
          }`}
        >
          {player.ovr}
        </span>

        {/* Elegant Condition Bar + % */}
        <div className="flex items-center gap-2">
          <div className="flex-1 h-[4.5px] rounded-full bg-black/35 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${player.condition}%`,
                backgroundColor: isSelected ? '#FFFFFF' : getCondColor(player.condition),
              }}
            />
          </div>
          <span
            className={`font-mono-tabular text-[11px] font-semibold w-8 text-right ${
              isSelected ? 'text-white' : 'text-slate-300'
            }`}
          >
            {player.condition}%
          </span>
        </div>

        {/* Duty Tag */}
        <span
          className={`font-mono-tabular text-[10.5px] font-bold text-center ${
            isSelected
              ? 'text-white'
              : player.duty === 'ATQ'
                ? 'text-[#55CCFF]'
                : player.duty === 'APO'
                  ? 'text-[#30E68E]'
                  : 'text-slate-400'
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
          className={`w-7 h-7 rounded-[4px] flex items-center justify-center transition-colors cursor-pointer ${
            isSelected
              ? 'bg-white/15 hover:bg-white/25 text-white'
              : 'bg-white/[0.04] hover:bg-[#FFC53D] text-slate-400 hover:text-white'
          }`}
        >
          <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  };

  return (
    <section
      aria-label="Escalação e banco de reservas"
      className="flex-1 min-h-0 flex flex-col px-3 pb-2.5 pt-1 overflow-hidden"
    >
      <div className="flex-1 min-h-0 rounded-[6px] bg-[#191C1A] border border-[#182B4B] flex flex-col overflow-hidden">
        {/* Roster Header & Clean Segmented Filter */}
        <div className="px-3.5 py-2 border-b border-[#333633] flex flex-wrap items-center justify-between gap-2 shrink-0 bg-[#0B1426]">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-white">
              Escalação
            </h2>
            <span className="text-[11.5px] font-mono-tabular text-slate-400">
              {starters.length} Titulares · {bench.length} Reservas · VS LDP
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden xl:inline text-[11px] text-slate-400">
              {swapMode
                ? 'Clique no 2º atleta para trocar'
                : 'Arraste para o campo ou sobre outro atleta para trocar'}
            </span>
            <div
              role="group"
              aria-label="Filtrar elenco"
              className="flex items-center gap-0.5 p-0.5 rounded-[4px] bg-[#111412] border border-[#182A49]"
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
                  className={`px-2.5 py-1 rounded-[3px] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-[#FFC53D] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Column Labels (Clean, Quiet, Zero Borders) */}
        <div className="px-6 py-1.5 grid grid-cols-[44px_minmax(0,1fr)_52px_48px_98px_46px_32px] items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-400 border-b border-white/[0.05] shrink-0">
          <span>Pos</span>
          <span>Atleta & Função</span>
          <span className="text-right">Fam</span>
          <span className="text-right">GER</span>
          <span>Condição</span>
          <span className="text-center">Tarefa</span>
          <span className="sr-only">Trocar</span>
        </div>

        {/* Scrollable Clean Player Rows */}
        <div
          ref={listRef}
          data-testid="roster-list-scroll"
          className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-2 space-y-1"
        >
          {(filter === 'all' || filter === 'starters') &&
            starters.map((player, idx) => {
              const slot = formation.slots[idx];
              return renderRow(
                player,
                slot?.label ?? player.position,
                slot?.sector ?? player.sector,
                true,
                idx,
              );
            })}

          {filter === 'all' && (
            <div className="pt-2 pb-1 px-2 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#6CC4F5]">
              <span>Banco de Reservas ({bench.length})</span>
              <span className="h-px flex-1 ml-3 bg-[#1A3157]" aria-hidden="true" />
            </div>
          )}

          {(filter === 'all' || filter === 'bench') &&
            bench.map((player) =>
              renderRow(player, player.position, player.sector, false, null),
            )}
        </div>
      </div>
    </section>
  );
};

// Memo: só re-renderiza quando hover/seleção mudam, não a cada pixel do drag.
export const SquadRosterStrip = React.memo(SquadRosterStripImpl);
