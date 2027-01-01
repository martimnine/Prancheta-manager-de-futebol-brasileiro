import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Flag,
  Shield,
  Sliders,
} from 'lucide-react';
import type { AdvancedInstructionOption } from '../advancedInstructions';
import type {
  DefensiveLineLevel,
  FormationCode,
  FormationDefinition,
  Mentality,
  PranchetaPlayer,
  PressingLevel,
  SetPieceAssignments,
  TacticalStyle,
  TacticsSettings,
  TempoLevel,
  WidthLevel,
} from '../types';

interface CoachingControlsPanelProps {
  settings: TacticsSettings;
  onChangeSettings: (next: TacticsSettings) => void;
  setPieces: SetPieceAssignments;
  onChangeSetPieces: (next: SetPieceAssignments) => void;
  starters: PranchetaPlayer[];
  familiarityAvg: number;
  setPieceBonus: number;
  formations: FormationDefinition[];
  advancedInstructionOptions: AdvancedInstructionOption[];
}

const STYLES: TacticalStyle[] = [
  'Equilíbrio',
  'Posse de Bola',
  'Contra-Ataque',
  'Pressão Alta',
];

const MENTALITIES: { id: Mentality; desc: string }[] = [
  { id: 'Defensiva', desc: 'Bloco compacto' },
  { id: 'Equilibrada', desc: 'Controle de jogo' },
  { id: 'Ofensiva', desc: 'Pressão e volume' },
];

function SegmentedRow<T extends string>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onSelect: (val: T) => void;
}) {
  const activeIdx = options.indexOf(value);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-slate-300">
          {label}
        </span>
        <span className="font-mono-tabular text-[11px] font-semibold text-[#FFC53D]">
          {value}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[4px] bg-[#111412] border border-[#333633]">
        {options.map((opt) => {
          const active = opt === value;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onSelect(opt)}
              aria-pressed={active}
              className={`py-1 px-1.5 rounded-[3px] text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#FFC53D] text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {/* Visual coaching intensity meter */}
      <div className="grid grid-cols-3 gap-1 h-[3px]">
        {[0, 1, 2].map((step) => (
          <div
            key={step}
            className={`rounded-full transition-colors ${
              step <= activeIdx ? 'bg-[#FFC53D]' : 'bg-[#162640]'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

const CoachingControlsPanelImpl: React.FC<CoachingControlsPanelProps> = ({
  settings,
  onChangeSettings,
  setPieces,
  onChangeSetPieces,
  starters,
  familiarityAvg,
  setPieceBonus,
  formations,
  advancedInstructionOptions,
}) => {
  const [instructionsOpen, setInstructionsOpen] = useState(false);

  const toggleInstruction = (id: string) => {
    const exists = settings.advancedInstructions.includes(id);
    onChangeSettings({
      ...settings,
      advancedInstructions: exists
        ? settings.advancedInstructions.filter((x) => x !== id)
        : [...settings.advancedInstructions, id],
    });
  };

  return (
    <aside
      aria-label="Módulos de comando técnico"
      className="w-full lg:w-[274px] xl:w-[288px] shrink-0 lg:h-full lg:overflow-y-auto no-scrollbar bg-[#191C1A] border-r border-[#2A2E2B] p-2.5 space-y-2.5"
    >
      {/* MODULE 1: SISTEMA & MENTALIDADE */}
      <section className="rounded-[5px] bg-[#1D201E] border border-[#2A2E2B] p-2.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
            <h2 className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-white">
              Sistema & Estilo
            </h2>
          </div>
          <span className="font-mono-tabular text-[11px] font-bold text-[#30E68E]">
            FAM. {familiarityAvg}%
          </span>
        </div>

        {/* Formation 4-button tactile selector */}
        <div className="space-y-1.5">
          <span className="block text-[10.5px] font-semibold uppercase tracking-[0.07em] text-slate-400">
            Formação
          </span>
          <div className="grid grid-cols-4 gap-1">
            {formations.map((f) => {
              const active = settings.formation === f.code;
              return (
                <button
                  key={f.code}
                  type="button"
                  onClick={() =>
                    onChangeSettings({ ...settings, formation: f.code as FormationCode })
                  }
                  aria-pressed={active}
                  className={`py-1.5 rounded-[4px] font-display text-[14px] font-bold tracking-wide transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FFC53D] text-white ring-1 ring-[#FFC53D]'
                      : 'bg-[#141716] text-slate-300 border border-[#333633] hover:border-[#6CC4F5] hover:text-white'
                  }`}
                >
                  {f.code}
                </button>
              );
            })}
          </div>
        </div>

        {/* Playing Style */}
        <div className="space-y-1">
          <label
            htmlFor="prancheta-style-select"
            className="block text-[10.5px] font-semibold uppercase tracking-[0.07em] text-slate-400"
          >
            Estilo de Jogo
          </label>
          <select
            id="prancheta-style-select"
            value={settings.style}
            onChange={(e) =>
              onChangeSettings({ ...settings, style: e.target.value as TacticalStyle })
            }
            className="w-full px-2.5 py-1.5 rounded-[4px] bg-[#141716] border border-[#3A3E3B] text-[12.5px] font-semibold text-white focus:outline-none focus:border-[#FFC53D]"
          >
            {STYLES.map((style) => (
              <option key={style} value={style}>
                {style}
              </option>
            ))}
          </select>
        </div>

        {/* Mentality Visual Coaching Selector */}
        <div className="space-y-1.5">
          <span className="block text-[10.5px] font-semibold uppercase tracking-[0.07em] text-slate-400">
            Mentalidade
          </span>
          <div className="space-y-1">
            {MENTALITIES.map((m) => {
              const active = settings.mentality === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeSettings({ ...settings, mentality: m.id })}
                  aria-pressed={active}
                  className={`w-full px-2.5 py-1.5 rounded-[4px] flex items-center justify-between text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E5B32E] text-white ring-1 ring-[#FFC53D]'
                      : 'bg-[#141716] text-slate-300 border border-[#333633] hover:border-[#4A4E4B]'
                  }`}
                >
                  <span className="text-[12px] font-bold">{m.id}</span>
                  <span
                    className={`text-[11px] ${
                      active ? 'text-sky-100' : 'text-slate-400'
                    }`}
                  >
                    {m.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* MODULE 2: DINÂMICA DE JOGO (TEMPO / PRESSING / WIDTH / LINE) */}
      <section className="rounded-[5px] bg-[#1D201E] border border-[#2A2E2B] p-2.5 space-y-2">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
          <h2 className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-white">
            Dinâmica de Jogo
          </h2>
        </div>

        <SegmentedRow<TempoLevel>
          label="Ritmo"
          options={['Lento', 'Médio', 'Rápido']}
          value={settings.tempo}
          onSelect={(tempo) => onChangeSettings({ ...settings, tempo })}
        />

        <SegmentedRow<PressingLevel>
          label="Pressão & Marcação"
          options={['Baixa', 'Média', 'Alta']}
          value={settings.pressing}
          onSelect={(pressing) => onChangeSettings({ ...settings, pressing })}
        />

        <SegmentedRow<WidthLevel>
          label="Largura"
          options={['Fechada', 'Normal', 'Aberta']}
          value={settings.width}
          onSelect={(width) => onChangeSettings({ ...settings, width })}
        />

        <SegmentedRow<DefensiveLineLevel>
          label="Linha Defensiva"
          options={['Baixa', 'Média', 'Alta']}
          value={settings.defensiveLine}
          onSelect={(defensiveLine) =>
            onChangeSettings({ ...settings, defensiveLine })
          }
        />
      </section>

      {/* MODULE 3: BOLAS PARADAS & LIDERANÇA */}
      <section className="rounded-[5px] bg-[#1D201E] border border-[#2A2E2B] p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
            <h2 className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-white">
              Bolas Paradas
            </h2>
          </div>
          <span className="font-mono-tabular text-[11px] font-bold text-[#30E68E]">
            ATQ +{setPieceBonus}
          </span>
        </div>

        <div className="space-y-2">
          {(
            [
              {
                key: 'captainId',
                label: 'Capitão',
                statFn: (p: PranchetaPlayer) => `L${p.leadership}`,
              },
              {
                key: 'penaltyTakerId',
                label: 'Pênaltis',
                statFn: (p: PranchetaPlayer) => `P${p.penaltyRating}`,
              },
              {
                key: 'freeKickTakerId',
                label: 'Faltas',
                statFn: (p: PranchetaPlayer) => `F${p.freeKickRating}`,
              },
              {
                key: 'cornerTakerId',
                label: 'Escanteios',
                statFn: (p: PranchetaPlayer) => `C${p.cornerRating}`,
              },
            ] as const
          ).map(({ key, label, statFn }) => (
            <div key={key} className="flex items-center justify-between gap-2">
              <label
                htmlFor={`setpiece-${key}`}
                className="text-[11px] font-semibold uppercase tracking-wide text-slate-300 shrink-0"
              >
                {label}
              </label>
              <select
                id={`setpiece-${key}`}
                value={setPieces[key]}
                onChange={(e) =>
                  onChangeSetPieces({ ...setPieces, [key]: e.target.value })
                }
                className="w-[148px] px-2 py-1 rounded-[4px] bg-[#141716] border border-[#3A3E3B] text-[11.5px] font-medium text-white focus:outline-none focus:border-[#FFC53D]"
              >
                {starters.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.name} ({statFn(player)})
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </section>

      {/* MODULE 4: INSTRUÇÕES AVANÇADAS */}
      <section className="rounded-[5px] bg-[#1D201E] border border-[#2A2E2B] overflow-hidden">
        <button
          type="button"
          onClick={() => setInstructionsOpen((prev) => !prev)}
          aria-expanded={instructionsOpen}
          className="w-full px-3 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
            <span className="font-display text-[14.5px] font-bold uppercase tracking-[0.07em] text-white">
              Instruções Avançadas
            </span>
          </span>
          <span className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#FFC53D]">
            <span>{settings.advancedInstructions.length}</span>
            {instructionsOpen ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </span>
        </button>

        {instructionsOpen && (
          <div className="px-3 pb-3 pt-1 border-t border-white/[0.06] space-y-1.5">
            {advancedInstructionOptions.map((opt) => {
              const active = settings.advancedInstructions.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleInstruction(opt.id)}
                  aria-pressed={active}
                  className={`w-full px-2.5 py-1.5 rounded-[4px] flex items-center justify-between text-[11.5px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#333633] text-white ring-1 ring-[#FFC53D]'
                      : 'bg-[#141716] text-slate-300 border border-[#333633] hover:border-[#4A4E4B]'
                  }`}
                >
                  <span className="truncate font-medium">{opt.label}</span>
                  <span
                    className={`text-[10px] font-semibold uppercase ml-2 ${
                      active ? 'text-[#30E68E]' : 'text-slate-500'
                    }`}
                  >
                    {active ? 'Ativa' : opt.tag}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </aside>
  );
};

// Memo: não re-renderiza durante o arrasto de jogadores na mesa.
export const CoachingControlsPanel = React.memo(CoachingControlsPanelImpl);
