import type { Player } from '../../game/types';
import {
  PITCH_ZONE_DEFINITIONS,
  type PitchZoneId,
  type PitchZoneOccupancy,
} from '../../sim/match/pitchZones';

const ZONE_FILL: Record<PitchZoneId, string> = {
  gol: 'rgba(217, 226, 234, 0.10)',
  defesa_esquerda: 'rgba(29, 78, 216, 0.16)',
  defesa_centro: 'rgba(29, 78, 216, 0.20)',
  defesa_direita: 'rgba(29, 78, 216, 0.16)',
  meio_esquerda: 'rgba(21, 122, 58, 0.16)',
  meio_centro: 'rgba(21, 122, 58, 0.20)',
  meio_direita: 'rgba(21, 122, 58, 0.16)',
  ataque_esquerda: 'rgba(180, 83, 9, 0.16)',
  ataque_centro: 'rgba(180, 83, 9, 0.20)',
  ataque_direita: 'rgba(180, 83, 9, 0.16)',
};

interface TacticalZoneOverlayProps {
  occupancy: PitchZoneOccupancy;
  selectedZoneId: PitchZoneId | null;
  onSelectZone: (zoneId: PitchZoneId) => void;
  onDropPlayerOnZone: (zoneId: PitchZoneId, playerId: string) => void;
}

export function TacticalZoneOverlay({
  occupancy,
  selectedZoneId,
  onSelectZone,
  onDropPlayerOnZone,
}: TacticalZoneOverlayProps) {
  return (
    <g aria-label="Zonas táticas do campo">
      {PITCH_ZONE_DEFINITIONS.map((zone) => {
        const cell = occupancy.byZone[zone.id];
        const selected = selectedZoneId === zone.id;
        const empty = cell.length === 0;
        return (
          <g
            key={zone.id}
            onClick={(event) => {
              event.stopPropagation();
              onSelectZone(zone.id);
            }}
            onDragOver={(event) => {
              event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              event.stopPropagation();
              const sourceId = event.dataTransfer.getData('text/plain');
              if (sourceId) onDropPlayerOnZone(zone.id, sourceId);
            }}
            className="cursor-pointer"
          >
            <rect
              x={zone.x}
              y={zone.y}
              width={zone.width}
              height={zone.height}
              fill={ZONE_FILL[zone.id]}
              fillOpacity={selected ? 1 : empty ? 0.55 : 0.9}
              stroke={selected ? '#FFC53D' : empty ? 'rgba(255,197,61,0.55)' : 'rgba(255,255,255,0.22)'}
              strokeWidth={selected ? 2.4 : 1.2}
              strokeDasharray={empty ? '5 4' : undefined}
            />
            <rect
              x={zone.x + 4}
              y={zone.y + 4}
              width={34}
              height={16}
              rx="3"
              fill="#0B1220"
              fillOpacity="0.72"
            />
            <text
              x={zone.x + 8}
              y={zone.y + 16}
              fill="#F5F7FA"
              fillOpacity={0.95}
              fontSize="11"
              fontWeight="700"
              fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            >
              {zone.shortLabel} {cell.length}
            </text>
          </g>
        );
      })}
    </g>
  );
}

interface TacticalZoneReadoutProps {
  occupancy: PitchZoneOccupancy;
  players: Player[];
  selectedZoneId: PitchZoneId | null;
  onSelectZone: (zoneId: PitchZoneId) => void;
}

export function TacticalZoneReadout({
  occupancy,
  players,
  selectedZoneId,
  onSelectZone,
}: TacticalZoneReadoutProps) {
  const playerName = (playerId: string | null) =>
    players.find((player) => player.id === playerId)?.shortName ?? 'Vaga';
  const selectedCell = occupancy.cells.find((cell) => cell.id === selectedZoneId) ?? null;

  return (
    <section
      aria-label="Ocupação das zonas táticas"
      className="mt-2.5 rounded-[10px] border border-white/[0.08] bg-[#191C1A]/90 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6CC4F5]">
            Zonas da formação {occupancy.formation}
          </div>
          <p className="mt-0.5 text-xs font-semibold tabular-nums text-white">{occupancy.summary}</p>
        </div>
        <p className="max-w-xl text-[11px] text-white/60">
          Toque numa zona para ver quem ocupa o espaço. Arraste um reserva para a zona e a troca entra
          na escalação.
        </p>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {occupancy.cells.map((cell) => {
          const selected = selectedZoneId === cell.id;
          return (
            <button
              key={cell.id}
              type="button"
              onClick={() => onSelectZone(cell.id)}
              aria-pressed={selected}
              className="focus-ring min-h-[44px] rounded-[9px] border px-2 py-1.5 text-left text-[11px] sm:min-h-0"
              style={
                selected
                  ? {
                      backgroundColor: 'rgba(255, 197, 61, 0.16)',
                      borderColor: '#FFC53D',
                      color: '#FFFFFF',
                    }
                  : {
                      backgroundColor: 'rgba(11, 21, 38, 0.7)',
                      borderColor: 'rgba(255,255,255,0.08)',
                      color: 'rgba(255,255,255,0.82)',
                    }
              }
            >
              <span className="block font-bold tabular-nums">
                {cell.shortLabel} · {cell.occupants.length}
              </span>
              <span className="block truncate text-[10px] text-white/55">
                {cell.occupants.length === 0
                  ? 'Vazia'
                  : cell.occupants.map((occupant) => playerName(occupant.playerId)).join(', ')}
              </span>
            </button>
          );
        })}
      </div>

      {selectedCell && (
        <p className="mt-2 text-xs text-white/75">
          {selectedCell.label}:{' '}
          {selectedCell.occupants.length === 0
            ? 'ninguém ocupa este espaço nesta formação.'
            : selectedCell.occupants.map((occupant) => playerName(occupant.playerId)).join(', ')}
        </p>
      )}

      {occupancy.notes.length > 0 && (
        <ul className="mt-2 space-y-1 text-[11px] text-[#D9E2EA]">
          {occupancy.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
