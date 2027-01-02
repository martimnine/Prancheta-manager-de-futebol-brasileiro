import React from 'react';
import {
  AlertTriangleIcon,
  AwardsLaurelIcon,
  CheckCircleIcon,
  DiagnosticsPulseIcon,
  FormFlameIcon,
  ScoutGlassIcon,
  StaffGroupIcon,
} from '../../components/game/PranchetaIcons';
import type {
  CoachingReport,
  DutyCode,
  PranchetaPlayer,
  ZoneHeatCell,
} from '../types';

interface CoachingReportPanelProps {
  selectedPlayer: PranchetaPlayer;
  isSelectedStarter: boolean;
  isSelectedCaptain: boolean;
  report: CoachingReport;
  onChangePlayerRole: (playerId: string, role: string) => void;
  onChangePlayerDuty: (playerId: string, duty: DutyCode) => void;
}

const DUTIES: DutyCode[] = ['DEF', 'APO', 'ATQ'];

function getZoneCellStyle(zone: ZoneHeatCell): string {
  if (zone.status === 'dominant') {
    return 'bg-[#133D29] border-[#2AE68E]/60 text-[#B8FFE0]';
  }
  if (zone.status === 'balanced') {
    return 'bg-[#1D201E] border-[#6CC4F5]/50 text-[#D9E2EA]';
  }
  return 'bg-[#3C2812] border-[#F5B73B]/55 text-[#FFE2A6]';
}

const CoachingReportPanelImpl: React.FC<CoachingReportPanelProps> = ({
  selectedPlayer,
  isSelectedStarter,
  isSelectedCaptain,
  report,
  onChangePlayerRole,
  onChangePlayerDuty,
}) => {
  return (
    <aside
      aria-label="Relatório técnico da comissão"
      className="w-full lg:w-[292px] xl:w-[322px] 2xl:w-[348px] shrink-0 bg-[#141816] border-t lg:border-t-0 lg:border-l border-white/[0.08] p-2.5 space-y-2.5"
    >
      {/* CARD 1: FUNÇÃO INDIVIDUAL DO ATLETA SELECIONADO */}
      <section className="rounded-[4px] bg-[#181D1A] border border-white/[0.08] p-2.5 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded-[3px] bg-[#FFC53D] text-[#0D110E] font-display text-[12px] font-bold tracking-wider leading-none shrink-0">
                {selectedPlayer.position}
              </span>
              <h2
                data-testid="coaching-selected-player"
                className="font-display text-[18px] font-bold uppercase tracking-[0.04em] text-white truncate leading-none"
              >
                {selectedPlayer.name}
              </h2>
              {isSelectedCaptain && (
                <span className="w-[16px] h-[16px] shrink-0 rounded-[3px] bg-[#FFC53D] text-[#0D110E] font-display text-[11px] font-extrabold inline-flex items-center justify-center leading-none">
                  C
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">
              {isSelectedStarter ? 'Titular' : 'Banco de Reservas'} · Camisa #{selectedPlayer.number} · Fam.{' '}
              <span className="text-[#4ADE80] tabular-nums font-semibold">
                {selectedPlayer.familiarity}%
              </span>
            </p>
          </div>

          <div className="text-right shrink-0">
            <div className="font-display text-[26px] font-bold text-white tabular-nums leading-none">
              {selectedPlayer.ovr}
            </div>
            <div className="text-[10px] tabular-nums text-[#4ADE80] font-semibold">
              {selectedPlayer.condition}% cond
            </div>
          </div>
        </div>

        {/* Duty Segmented Control (DEF / APO / ATQ) */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
            Tarefa em Campo
          </span>
          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[3px] bg-[#111513] border border-white/[0.08]">
            {DUTIES.map((duty) => {
              const active = selectedPlayer.duty === duty;
              return (
                <button
                  key={duty}
                  type="button"
                  onClick={() => onChangePlayerDuty(selectedPlayer.id, duty)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 rounded-[2px] tabular-nums text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? duty === 'ATQ'
                        ? 'bg-[#FFC53D] text-[#0D110E]'
                        : duty === 'APO'
                          ? 'bg-[#22C55E] text-[#0A0F0C]'
                          : 'bg-zinc-200 text-[#0D110E]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {duty}
                </button>
              );
            })}
          </div>
        </div>

        {/* Role Selector */}
        <div>
          <label
            htmlFor="player-role-select"
            className="block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400 mb-1"
          >
            Função Tática
          </label>
          <select
            id="player-role-select"
            value={selectedPlayer.role}
            onChange={(e) => onChangePlayerRole(selectedPlayer.id, e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-[3px] bg-[#111513] border border-white/[0.12] text-[12px] font-semibold text-white focus:outline-none focus:border-[#FFC53D]"
          >
            {selectedPlayer.availableRoles.map((role) => (
              <option key={role} value={role}>
                {role} ({selectedPlayer.familiarity}%)
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* CARD 2: QUALIDADE DA FORMAÇÃO, ENTROSAMENTO E EQUILÍBRIO */}
      <section className="rounded-[4px] bg-[#181D1A] border border-white/[0.08] p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AwardsLaurelIcon className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
            <h2 className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-white">
              Análise da Formação
            </h2>
          </div>
          <span className="tabular-nums text-[12px] font-bold text-[#4ADE80]">
            {report.formationQuality}/100
          </span>
        </div>

        {/* Key Metric Triad */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="rounded-[3px] bg-[#111513] border border-white/[0.08] px-1.5 py-1.5 text-center">
            <div className="text-[9.5px] uppercase tracking-wider text-zinc-400 truncate">
              Entrosamento
            </div>
            <div className="font-display text-[20px] font-bold text-[#4ADE80] tabular-nums leading-tight">
              {report.chemistryScore}%
            </div>
          </div>
          <div className="rounded-[3px] bg-[#111513] border border-white/[0.08] px-1.5 py-1.5 text-center">
            <div className="text-[9.5px] uppercase tracking-wider text-zinc-400 truncate">
              Familiaridade
            </div>
            <div className="font-display text-[20px] font-bold text-white tabular-nums leading-tight">
              {report.familiarityAvg}%
            </div>
          </div>
          <div className="rounded-[3px] bg-[#111513] border border-white/[0.08] px-1.5 py-1.5 text-center">
            <div className="text-[9.5px] uppercase tracking-wider text-zinc-400 truncate">
              Duplas
            </div>
            <div className="font-display text-[20px] font-bold text-[#6CC4F5] tabular-nums leading-tight">
              {report.synergyPairsCount}
            </div>
          </div>
        </div>

        {/* Team Balance Bars (Defesa / Meio / Ataque) */}
        <div className="space-y-2 pt-0.5">
          {(
            [
              { label: 'Solidez Defensiva', value: report.balanceScore.defensive, color: '#38BDF8' },
              { label: 'Controle do Meio', value: report.balanceScore.midfield, color: '#22C55E' },
              { label: 'Volume Ofensivo', value: report.balanceScore.offensive, color: '#FFC53D' },
            ] as const
          ).map((bar) => (
            <div key={bar.label} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-300 font-medium">{bar.label}</span>
                <span className="tabular-nums font-bold text-white">
                  {bar.value}%
                </span>
              </div>
              <div className="h-[4px] rounded-full bg-[#111513] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${bar.value}%`, backgroundColor: bar.color }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="pt-1.5 border-t border-white/[0.08] flex items-center justify-between text-[11px] tabular-nums text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <StaffGroupIcon className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
            <span>
              Corredores E{report.corridors.e} · C{report.corridors.c} · D{report.corridors.d}
            </span>
          </span>
          <span className="text-[#4ADE80]">+1.3A / +0.65M</span>
        </div>
      </section>

      {/* CARD 3: DOMÍNIO DE CAMPO E MAPA DE CALOR POR ZONAS */}
      <section className="rounded-[4px] bg-[#181D1A] border border-white/[0.08] p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FormFlameIcon className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
            <h2 className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-white">
              Domínio de Campo
            </h2>
          </div>
          <span className="text-[10.5px] tabular-nums text-zinc-400">
            Mapa de Zonas
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5" data-testid="pitch-heat-grid">
          {report.zoneHeat.map((zone) => (
            <div
              key={zone.id}
              className={`rounded-[3px] border px-2 py-1 flex flex-col items-center justify-center ${getZoneCellStyle(
                zone,
              )}`}
            >
              <span className="text-[9.5px] font-semibold uppercase tracking-wider opacity-85">
                {zone.label}
              </span>
              <span className="font-display text-[15px] font-bold tabular-nums leading-tight">
                {zone.intensity}%
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between text-[10.5px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5 text-[#4ADE80]">
            <span className="inline-block w-2.5 h-1.5 rounded-[1px] bg-[#4ADE80]" aria-hidden="true" />
            <span>Domínio Alto</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            <span className="inline-block w-2.5 h-1.5 rounded-[1px] bg-[#6CC4F5]" aria-hidden="true" />
            <span>Equilibrado</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#FFC53D]">
            <span className="inline-block w-2.5 h-1.5 rounded-[1px] bg-[#FFC53D]" aria-hidden="true" />
            <span>Exposto</span>
          </span>
        </div>
      </section>

      {/* CARD 4: RELATÓRIO DA COMISSÃO — FORÇAS, ATENÇÃO E ADVERSÁRIO */}
      <section className="rounded-[4px] bg-[#181D1A] border border-white/[0.08] p-2.5 space-y-2">
        <div className="flex items-center gap-2">
          <DiagnosticsPulseIcon className="w-4 h-4 text-[#FFC53D]" aria-hidden="true" />
          <h2 className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-white">
            Relatório Técnico
          </h2>
        </div>

        {/* Strengths */}
        <div className="space-y-1.5">
          {report.strengths.map((item) => (
            <div
              key={item.title}
              className="rounded-[3px] bg-[#0F1F18] border border-[#22C55E]/30 p-2.5 space-y-0.5"
            >
              <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#4ADE80]">
                <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{item.title}</span>
              </div>
              <p className="text-[11px] text-zinc-300 leading-snug">{item.detail}</p>
            </div>
          ))}
        </div>

        {/* Weaknesses */}
        <div className="space-y-1.5">
          {report.weaknesses.map((item) => (
            <div
              key={item.title}
              className="rounded-[3px] bg-[#1F1A0F] border border-[#FFC53D]/30 p-2.5 space-y-0.5"
            >
              <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#FFC53D]">
                <AlertTriangleIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{item.title}</span>
              </div>
              <p className="text-[11px] text-zinc-300 leading-snug">{item.detail}</p>
            </div>
          ))}
        </div>

        {/* Next Opponent Scout Card */}
        <div className="rounded-[3px] bg-[#111513] border border-white/[0.12] p-2.5 space-y-0.5">
          <div className="flex items-center justify-between text-[11.5px] font-bold text-[#FFC53D]">
            <span className="inline-flex items-center gap-1.5">
              <ScoutGlassIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Próximo: {report.opponentAlert.club}</span>
            </span>
            <span className="tabular-nums text-[11px] text-white">
              {report.opponentAlert.formation}
            </span>
          </div>
          <p className="text-[11px] text-zinc-300 leading-snug">
            {report.opponentAlert.note}
          </p>
        </div>
      </section>
    </aside>
  );
};

// Memo: não re-renderiza durante o arrasto de jogadores na mesa.
export const CoachingReportPanel = React.memo(CoachingReportPanelImpl);
