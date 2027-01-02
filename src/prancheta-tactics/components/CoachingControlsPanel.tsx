import React, { useState } from 'react';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  MatchFlagIcon,
  ShieldAlertIcon,
  SlidersControlIcon,
  TacticsBoardIcon,
} from '../../components/game/PranchetaIcons';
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
        <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-zinc-300">
          {label}
        </span>
        <span className="tabular-nums text-[11px] font-semibold text-[#FFC53D]">
          {value}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[3px] bg-[#111513] border border-white/[0.08]">
        {options.map((opt) => {
          const active = opt === value;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onSelect(opt)}
              aria-pressed={active}
              className={`py-1 px-1.5 rounded-[2px] text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#FFC53D] text-[#0D110E] font-bold'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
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
              step <= activeIdx ? 'bg-[#FFC53D]' : 'bg-white/[0.08]'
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
      className="w-full lg:w-[254px] xl:w-[274px] 2xl:w-[288px] shrink-0 bg-[#141816] border-b lg:border-b-0 lg:border-r border-white/[0.08] p-2.5 space-y-2.5"
    >
      {/* MODULE 1: SISTEMA E MENTALIDADE */}
      <section className="rounded-[4px] bg-[#181D1A] border border-white/[0.08] p-2.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TacticsBoardIcon className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
            <h2 className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-white">
              Sistema e Estilo
            </h2>
          </div>
          <span className="tabular-nums text-[11px] font-bold text-[#4ADE80]">
            FAM. {familiarityAvg}%
          </span>
        </div>

        {/* Formation 4-button tactile selector */}
        <div className="space-y-1.5">
          <span className="block text-[10.5px] font-semibold uppercase tracking-[0.07em] text-zinc-400">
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
                  className={`py-1.5 rounded-[3px] font-display text-[14px] font-bold tracking-wide transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FFC53D] text-[#0D110E] ring-1 ring-[#FFC53D]'
                      : 'bg-[#111513] text-zinc-300 border border-white/[0.08] hover:border-white/25 hover:text-white'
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
            className="block text-[10.5px] font-semibold uppercase tracking-[0.07em] text-zinc-400"
          >
            Estilo de Jogo
          </label>
          <select
            id="prancheta-style-select"
            value={settings.style}
            onChange={(e) =>
              onChangeSettings({ ...settings, style: e.target.value as TacticalStyle })
            }
            className="w-full px-2.5 py-1.5 rounded-[3px] bg-[#111513] border border-white/[0.12] text-[12.5px] font-semibold text-white focus:outline-none focus:border-[#FFC53D]"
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
          <span className="block text-[10.5px] font-semibold uppercase tracking-[0.07em] text-zinc-400">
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
                  className={`w-full px-2.5 py-1.5 rounded-[3px] flex items-center justify-between text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FFC53D] text-[#0D110E] ring-1 ring-[#FFC53D]'
                      : 'bg-[#111513] text-zinc-300 border border-white/[0.08] hover:border-white/20 hover:text-white'
                  }`}
                >
                  <span className="text-[12px] font-bold">{m.id}</span>
                  <span
                    className={`text-[11px] ${
                      active ? 'text-[#0D110E]/80 font-medium' : 'text-zinc-400'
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
      <section className="rounded-[4px] bg-[#181D1A] border border-white/[0.08] p-2.5 space-y-2">
        <div className="flex items-center gap-2">
          <SlidersControlIcon className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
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
          label="Pressão e Marcação"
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

      {/* MODULE 3: BOLAS PARADAS E LIDERANÇA */}
      <section className="rounded-[4px] bg-[#181D1A] border border-white/[0.08] p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MatchFlagIcon className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
            <h2 className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-white">
              Bolas Paradas
            </h2>
          </div>
          <span className="tabular-nums text-[11px] font-bold text-[#4ADE80]">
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
                className="text-[11px] font-semibold uppercase tracking-wide text-zinc-300 shrink-0"
              >
                {label}
              </label>
              <select
                id={`setpiece-${key}`}
                value={setPieces[key]}
                onChange={(e) =>
                  onChangeSetPieces({ ...setPieces, [key]: e.target.value })
                }
                className="flex-1 min-w-0 max-w-[156px] px-2 py-1 rounded-[3px] bg-[#111513] border border-white/[0.12] text-[11.5px] font-medium text-white focus:outline-none focus:border-[#FFC53D]"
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
      <section className="rounded-[4px] bg-[#181D1A] border border-white/[0.08] overflow-hidden">
        <button
          type="button"
          onClick={() => setInstructionsOpen((prev) => !prev)}
          aria-expanded={instructionsOpen}
          className="w-full px-3 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <ShieldAlertIcon className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
            <span className="font-display text-[14.5px] font-bold uppercase tracking-[0.07em] text-white">
              Instruções Avançadas
            </span>
          </span>
          <span className="flex items-center gap-1.5 text-[11px] tabular-nums text-[#FFC53D]">
            <span>{settings.advancedInstructions.length}</span>
            {instructionsOpen ? (
              <ChevronUpIcon className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDownIcon className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </span>
        </button>

        {instructionsOpen && (
          <div className="px-3 pb-3 pt-1.5 border-t border-white/[0.08] space-y-1.5">
            {advancedInstructionOptions.map((opt) => {
              const active = settings.advancedInstructions.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleInstruction(opt.id)}
                  aria-pressed={active}
                  className={`w-full px-2.5 py-1.5 rounded-[3px] flex items-center justify-between text-[11.5px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#262318] text-white ring-1 ring-[#FFC53D]/80'
                      : 'bg-[#111513] text-zinc-300 border border-white/[0.08] hover:border-white/20'
                  }`}
                >
                  <span className="truncate font-medium">{opt.label}</span>
                  <span
                    className={`text-[10px] font-semibold uppercase ml-2 shrink-0 ${
                      active ? 'text-[#4ADE80]' : 'text-zinc-500'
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
