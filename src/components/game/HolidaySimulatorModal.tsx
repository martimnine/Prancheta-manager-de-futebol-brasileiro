import { useMemo, useState } from 'react';
import {
  DEFAULT_HOLIDAY_CONFIG,
  computeHolidayTargetDate,
  type HolidayConfig,
  type HolidayDurationPreset,
  type HolidaySummary,
} from '../../game/holidayEngine';
import { formatCurrencyShortBRL, getUserClub } from '../../game/simulationLoop';
import type { ScreenNavigationIntent } from '../../game/careerGuidance';
import type { GameState, ScreenId } from '../../game/types';
import type { HolidayProgress } from '../../hooks/useHolidaySimulation';
import {
  AlertTriangleIcon,
  CalendarClockIcon,
  CalendarMatchIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  CloseCrossIcon,
  ExpandViewIcon,
  MedicalCrossIcon,
  PauseBarsIcon,
  PlayArrowIcon,
  ShieldAlertIcon,
  SkipForwardIcon,
  TacticsBoardIcon,
  TransferArrowsIcon,
} from './PranchetaIcons';

interface HolidaySimulatorModalProps {
  isOpen: boolean;
  state: GameState;
  isRunning: boolean;
  isPaused: boolean;
  progress: HolidayProgress | null;
  summary: HolidaySummary | null;
  initialConfig?: HolidayConfig;
  onClose: () => void;
  onStart: (
    preset: HolidayDurationPreset,
    config: HolidayConfig,
    options?: { startMinimized?: boolean }
  ) => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onMinimize: () => void;
  onClearSummary: () => void;
  onNavigateToEvent: (screen: ScreenId, intent?: ScreenNavigationIntent) => void;
}

interface HolidayMinimizedPillProps {
  progress: HolidayProgress;
  summary: HolidaySummary;
  isRunning: boolean;
  isPaused: boolean;
  onExpand: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

const PRESET_OPTIONS: Array<{
  id: HolidayDurationPreset;
  label: string;
  shortLabel: string;
}> = [
  { id: '7d', label: '7 dias', shortLabel: '1 semana' },
  { id: '14d', label: '14 dias', shortLabel: '2 semanas' },
  { id: '30d', label: '1 mês', shortLabel: '30 dias' },
  { id: '90d', label: '3 meses', shortLabel: '90 dias' },
  { id: 'until_transfer_window', label: 'Próxima Janela', shortLabel: 'Mercado' },
  { id: 'until_end_of_season', label: 'Fim da Temporada', shortLabel: 'Ciclo anual' },
];

const SPEED_OPTIONS: Array<{ label: string; ms: number }> = [
  { label: 'Cadenciado', ms: 320 },
  { label: 'Padrão', ms: 180 },
  { label: 'Rápido', ms: 90 },
];

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
  accent = 'gold',
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  accent?: 'gold' | 'crimson';
}) {
  const activeBg = accent === 'crimson' ? 'bg-[#DC2626]' : 'bg-[#F5C518]';
  const activeRing =
    accent === 'crimson' ? 'border-[#DC2626]/40 bg-[#DC2626]/10' : 'border-[#F5C518]/35 bg-[#F5C518]/[0.06]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center justify-between gap-3 rounded-[4px] border px-3 py-2.5 text-left transition-colors ${
        checked ? activeRing : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
      }`}
    >
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[#F4F6F5]">{label}</div>
        <div className="mt-0.5 text-[11px] leading-snug text-white/55">{hint}</div>
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? activeBg : 'bg-white/15'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-[#121513] transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

export function HolidayMinimizedPill({
  progress,
  summary,
  isRunning,
  isPaused,
  onExpand,
  onPause,
  onResume,
  onStop,
}: HolidayMinimizedPillProps) {
  const lastMatch = summary.matches.length > 0 ? summary.matches[summary.matches.length - 1] : null;
  const lastScoreText = lastMatch
    ? `${lastMatch.outcome} ${lastMatch.userGoals}x${lastMatch.opponentGoals} ${lastMatch.opponentShortName}`
    : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 top-[52px] z-40 flex max-w-[95vw] -translate-x-1/2 items-center gap-2 overflow-hidden rounded-full border border-[#F5C518]/40 bg-[#121513]/96 px-3 py-1.5 text-xs shadow-[0_12px_32px_rgba(0,0,0,0.65),0_0_20px_rgba(245,197,24,0.16)] backdrop-blur-md lg:top-[56px]"
    >
      <button
        type="button"
        onClick={onExpand}
        className="flex min-w-0 items-center gap-2 text-left transition-opacity hover:opacity-90"
        title="Expandir painel de férias"
      >
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${
            isRunning
              ? 'animate-pulse bg-[#F5C518] shadow-[0_0_8px_rgba(245,197,24,0.9)]'
              : 'bg-[#DC2626]'
          }`}
        />
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[#F5C518]">
          {isRunning ? 'Férias' : 'Pausado'}
        </span>
        <span className="tabular-nums whitespace-nowrap text-[11px] font-semibold text-white">
          {progress.currentDateLabel}
        </span>
        <span className="tabular-nums hidden whitespace-nowrap text-[10px] text-white/60 sm:inline">
          ({progress.daysSimulated}/{progress.totalTargetDays}d)
        </span>
        {lastScoreText && (
          <span
            className={`tabular-nums hidden whitespace-nowrap rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold md:inline ${
              lastMatch?.outcome === 'V'
                ? 'bg-emerald-500/20 text-emerald-300'
                : lastMatch?.outcome === 'D'
                  ? 'bg-[#DC2626]/20 text-red-300'
                  : 'bg-white/10 text-white/80'
            }`}
          >
            {lastScoreText}
          </span>
        )}
      </button>

      <div className="flex shrink-0 items-center gap-1 border-l border-white/12 pl-2">
        <button
          type="button"
          onClick={onExpand}
          className="inline-flex h-6 items-center gap-1 rounded-full bg-white/[0.08] px-2 text-[10px] font-semibold text-white/90 transition-colors hover:bg-white/[0.15]"
          aria-label="Expandir simulação de férias"
        >
          <ExpandViewIcon className="h-3 w-3" aria-hidden="true" />
          <span className="hidden sm:inline">Expandir</span>
        </button>

        {isRunning ? (
          <button
            type="button"
            onClick={onPause}
            className="inline-flex h-6 items-center gap-1 rounded-full bg-[#F5C518]/20 px-2 text-[10px] font-semibold text-[#F5C518] transition-colors hover:bg-[#F5C518]/30"
            aria-label="Pausar simulação"
          >
            <PauseBarsIcon className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Pausar</span>
          </button>
        ) : isPaused ? (
          <button
            type="button"
            onClick={onResume}
            className="inline-flex h-6 items-center gap-1 rounded-full bg-emerald-500/25 px-2 text-[10px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/35"
            aria-label="Retomar simulação"
          >
            <PlayArrowIcon className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Retomar</span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={onStop}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DC2626]/20 text-red-300 transition-colors hover:bg-[#DC2626]/35"
          aria-label="Encerrar férias e reassumir comando"
          title="Encerrar e ver relatório"
        >
          <CloseCrossIcon className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function HolidaySimulatorModal({
  isOpen,
  state,
  isRunning,
  isPaused,
  progress,
  summary,
  initialConfig,
  onClose,
  onStart,
  onPause,
  onResume,
  onStop,
  onMinimize,
  onClearSummary,
  onNavigateToEvent,
}: HolidaySimulatorModalProps) {
  const [preset, setPreset] = useState<HolidayDurationPreset>('14d');
  const [draftConfig, setDraftConfig] = useState<HolidayConfig>(
    initialConfig ?? DEFAULT_HOLIDAY_CONFIG
  );

  const userClub = getUserClub(state);
  const assistantStaff = userClub.staff?.find((s) => s.role === 'auxiliar');
  const targetInfo = useMemo(
    () => computeHolidayTargetDate(state, preset),
    [state, preset]
  );

  if (!isOpen) return null;

  const isCompletedReport = Boolean(summary && summary.completed && !isRunning && !isPaused);
  const isActiveLive = Boolean(summary && (isRunning || isPaused));

  const handleCloseClick = () => {
    if (isRunning) {
      onMinimize();
      return;
    }
    if (isCompletedReport) {
      onClearSummary();
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Modo Férias e Auxiliar Técnico"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-[700px] flex-col overflow-hidden rounded-[6px] border border-white/15 bg-[#121513] text-[#F4F6F5] shadow-[0_24px_64px_rgba(0,0,0,0.82)]">
        {/* Faixa editorial superior */}
        <div
          aria-hidden="true"
          className="h-1 w-full"
          style={{
            background: isCompletedReport
              ? summary?.pauseReason?.code === 'job_risk' ||
                summary?.pauseReason?.code === 'starter_injury'
                ? 'linear-gradient(90deg, #DC2626 0%, #F5C518 100%)'
                : 'linear-gradient(90deg, #F5C518 0%, #10B981 100%)'
              : 'linear-gradient(90deg, #F5C518 0%, #DC2626 100%)',
          }}
        />

        {/* Cabeçalho */}
        <header className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[#F5C518]/35 bg-[#F5C518]/12 text-[#F5C518]">
              <CalendarClockIcon className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#F5C518]">
                {isCompletedReport
                  ? 'Relatório de Retorno'
                  : isActiveLive
                    ? 'Simulação em Andamento'
                    : 'Delegação ao Auxiliar Técnico'}
              </div>
              <h2 className="font-display truncate text-lg font-bold uppercase tracking-wide text-white">
                {isCompletedReport
                  ? 'Resumo das Férias'
                  : isActiveLive
                    ? `${userClub.name} em Modo Férias`
                    : 'Modo Férias e Simulador de Período'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseClick}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-white/12 bg-white/[0.04] text-white/75 transition-colors hover:bg-white/[0.1] hover:text-white"
            aria-label={isRunning ? 'Minimizar para segundo plano' : 'Fechar modal'}
            title={isRunning ? 'Minimizar para barra superior' : 'Fechar'}
          >
            <CloseCrossIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Corpo rolável */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {/* MODO 1: CONFIGURAÇÃO */}
          {!isActiveLive && !isCompletedReport && (
            <div className="space-y-4">
              {/* Cartão do Auxiliar Técnico */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <TacticsBoardIcon className="h-4 w-4 text-[#F5C518]" aria-hidden="true" />
                  <div>
                    <div className="text-xs font-semibold text-white">
                      {assistantStaff
                        ? `Auxiliar no comando: ${assistantStaff.name} (Nível ${assistantStaff.rating})`
                        : 'Auxiliar Técnico da comissão permanente'}
                    </div>
                    <div className="text-[11px] text-white/55">
                      Você pode minimizar a simulação para a barra superior e continuar navegando no clube.
                    </div>
                  </div>
                </div>
                <span className="tabular-nums rounded-[2px] border border-[#F5C518]/30 bg-[#F5C518]/10 px-2 py-0.5 text-[11px] font-bold text-[#F5C518]">
                  Alvo: {targetInfo.targetDateLabel}
                </span>
              </div>

              {/* Período */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/70">
                    Período de Simulação
                  </span>
                  <span className="tabular-nums text-[11px] text-white/55">
                    ~{targetInfo.estimatedDays} dias corridos
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {PRESET_OPTIONS.map((item) => {
                    const selected = preset === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPreset(item.id)}
                        className={`rounded-[4px] border px-3 py-2.5 text-left transition-all ${
                          selected
                            ? 'border-[#F5C518] bg-[#F5C518]/14 text-white shadow-[0_0_16px_rgba(245,197,24,0.12)]'
                            : 'border-white/[0.08] bg-white/[0.02] text-white/75 hover:border-white/20 hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="text-xs font-bold">{item.label}</div>
                        <div className="mt-0.5 text-[10px] text-white/55">{item.shortLabel}</div>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-white/60">{targetInfo.description}</p>
              </div>

              {/* Diretrizes do Auxiliar Técnico */}
              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-white/70">
                  Instruções ao Auxiliar Técnico
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <ToggleRow
                    label="Escalação automática"
                    hint="Substitui suspensos, lesionados e atletas desgastados."
                    checked={draftConfig.assistantAutoLineup}
                    onChange={(v) => setDraftConfig((prev) => ({ ...prev, assistantAutoLineup: v }))}
                  />
                  <ToggleRow
                    label="Manter tática atual"
                    hint={`Preserva a formação ${userClub.formation} e o desenho tático.`}
                    checked={draftConfig.assistantUseCurrentTactic}
                    onChange={(v) =>
                      setDraftConfig((prev) => ({ ...prev, assistantUseCurrentTactic: v }))
                    }
                  />
                  <ToggleRow
                    label="Recusar propostas automaticamente"
                    hint="Rejeita ofertas recebidas por atletas sem interromper."
                    checked={draftConfig.autoRejectTransferOffers}
                    onChange={(v) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        autoRejectTransferOffers: v,
                        pauseOnTransferOffer: v ? false : prev.pauseOnTransferOffer,
                      }))
                    }
                  />
                  <div className="flex flex-col justify-between rounded-[4px] border border-white/[0.08] bg-white/[0.02] px-3 py-2.5">
                    <div className="text-xs font-semibold text-[#F4F6F5]">Ritmo da simulação</div>
                    <div className="mt-2 flex gap-1.5">
                      {SPEED_OPTIONS.map((opt) => {
                        const active = draftConfig.speedMs === opt.ms;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() =>
                              setDraftConfig((prev) => ({ ...prev, speedMs: opt.ms }))
                            }
                            className={`flex-1 rounded-[3px] border px-2 py-1 text-[10px] font-bold transition-colors ${
                              active
                                ? 'border-[#F5C518] bg-[#F5C518]/20 text-[#F5C518]'
                                : 'border-white/10 bg-white/[0.03] text-white/65 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Pausas automáticas de segurança */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white/70">
                  <ShieldAlertIcon className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                  <span>Pausas Automáticas de Segurança</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <ToggleRow
                    label="Pausar em proposta de transferência"
                    hint="Interrompe assim que chegar oferta oficial por atleta."
                    checked={draftConfig.pauseOnTransferOffer && !draftConfig.autoRejectTransferOffers}
                    accent="crimson"
                    onChange={(v) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        pauseOnTransferOffer: v,
                        autoRejectTransferOffers: v ? false : prev.autoRejectTransferOffers,
                      }))
                    }
                  />
                  <ToggleRow
                    label="Pausar em lesão de titular"
                    hint="Interrompe se um titular ficar 5 dias ou mais fora."
                    checked={draftConfig.pauseOnStarterInjury}
                    accent="crimson"
                    onChange={(v) =>
                      setDraftConfig((prev) => ({ ...prev, pauseOnStarterInjury: v }))
                    }
                  />
                  <ToggleRow
                    label="Pausar em jogo decisivo"
                    hint="Clássicos, mata-mata, finais ou últimas rodadas."
                    checked={draftConfig.pauseOnDecisiveMatch}
                    accent="crimson"
                    onChange={(v) =>
                      setDraftConfig((prev) => ({ ...prev, pauseOnDecisiveMatch: v }))
                    }
                  />
                  <ToggleRow
                    label="Pausar se cargo ficar em risco"
                    hint="Alerta da diretoria, ultimato ou queda crítica de apoio."
                    checked={draftConfig.pauseOnJobRisk}
                    accent="crimson"
                    onChange={(v) =>
                      setDraftConfig((prev) => ({ ...prev, pauseOnJobRisk: v }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* MODO 2: SIMULAÇÃO AO VIVO */}
          {isActiveLive && summary && progress && (
            <div className="space-y-4">
              <div className="rounded-[4px] border border-[#F5C518]/30 bg-[#F5C518]/[0.06] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#F5C518]">
                      {isRunning ? 'Calendário avançando ao vivo' : 'Simulação pausada'}
                    </div>
                    <div className="mt-0.5 tabular-nums text-xl font-bold text-white">
                      {progress.currentDateLabel}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-xs font-bold text-white">
                      {progress.daysSimulated} / {progress.totalTargetDays} dias
                    </div>
                    <div className="text-[11px] text-white/60">
                      Alvo: {progress.targetDateLabel}
                    </div>
                  </div>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F5C518] to-emerald-400 transition-[width] duration-150"
                    style={{ width: `${Math.max(4, progress.pct)}%` }}
                  />
                </div>
              </div>

              {/* KPIs parciais */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.03] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                    Retrospecto
                  </div>
                  <div className="mt-1 tabular-nums text-base font-bold text-white">
                    {summary.wins}V · {summary.draws}E · {summary.losses}D
                  </div>
                </div>
                <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.03] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                    Gols
                  </div>
                  <div className="mt-1 tabular-nums text-base font-bold text-white">
                    {summary.goalsFor} : {summary.goalsAgainst}
                  </div>
                </div>
                <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.03] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                    Caixa no Período
                  </div>
                  <div
                    className={`mt-1 tabular-nums text-base font-bold ${
                      summary.budgetDelta >= 0 ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    {summary.budgetDelta >= 0 ? '+' : ''}
                    {formatCurrencyShortBRL(summary.budgetDelta)}
                  </div>
                </div>
                <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.03] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                    Lesões / Ofertas
                  </div>
                  <div className="mt-1 tabular-nums text-base font-bold text-white">
                    {summary.injuries.length} · {summary.offersReceived}
                  </div>
                </div>
              </div>

              {/* Feed ao vivo */}
              <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.02] p-3">
                <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white/60">
                  Boletim do Auxiliar Técnico
                </div>
                {summary.events.length === 0 ? (
                  <p className="text-xs text-white/50">
                    Treinos diários em andamento. Os placares e alertas aparecerão aqui.
                  </p>
                ) : (
                  <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                    {summary.events.slice(0, 12).map((ev) => (
                      <li
                        key={ev.id}
                        className="flex items-center justify-between gap-2 rounded-[3px] border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5 text-xs"
                      >
                        <span
                          className={
                            ev.tone === 'positive'
                              ? 'text-emerald-300'
                              : ev.tone === 'danger'
                                ? 'text-red-300'
                                : ev.tone === 'warning'
                                  ? 'text-[#F5C518]'
                                  : 'text-white/80'
                          }
                        >
                          {ev.text}
                        </span>
                        <span className="tabular-nums shrink-0 text-[10px] text-white/45">
                          {ev.dateLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* MODO 3: RELATÓRIO DE RETORNO */}
          {isCompletedReport && summary && (
            <div className="space-y-4">
              {summary.pauseReason && (
                <div
                  className={`flex items-start gap-3 rounded-[4px] border p-3.5 ${
                    summary.pauseReason.code === 'job_risk' ||
                    summary.pauseReason.code === 'starter_injury' ||
                    summary.pauseReason.code === 'squad_insufficient'
                      ? 'border-[#DC2626]/45 bg-[#DC2626]/12'
                      : summary.pauseReason.code === 'target_reached'
                        ? 'border-emerald-400/35 bg-emerald-500/10'
                        : 'border-[#F5C518]/40 bg-[#F5C518]/10'
                  }`}
                >
                  {summary.pauseReason.code === 'target_reached' ? (
                    <CheckCircleIcon
                      className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangleIcon
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        summary.pauseReason.code === 'job_risk' ||
                        summary.pauseReason.code === 'starter_injury'
                          ? 'text-red-300'
                          : 'text-[#F5C518]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">
                      {summary.pauseReason.title}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/75">
                      {summary.pauseReason.detail}
                    </p>
                  </div>
                </div>
              )}

              {/* Métricas consolidadas */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.03] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                    Dias Simulados
                  </div>
                  <div className="mt-1 tabular-nums text-lg font-bold text-white">
                    {summary.daysSimulated}d
                  </div>
                </div>
                <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.03] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                    Campanha (V-E-D)
                  </div>
                  <div className="mt-1 tabular-nums text-lg font-bold text-white">
                    <span className="text-emerald-300">{summary.wins}</span>-
                    <span className="text-white/80">{summary.draws}</span>-
                    <span className="text-red-300">{summary.losses}</span>
                  </div>
                </div>
                <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.03] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                    Gols Pró / Contra
                  </div>
                  <div className="mt-1 tabular-nums text-lg font-bold text-white">
                    {summary.goalsFor} / {summary.goalsAgainst}
                  </div>
                </div>
                <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.03] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55">
                    Saldo Financeiro
                  </div>
                  <div
                    className={`mt-1 tabular-nums text-lg font-bold ${
                      summary.budgetDelta >= 0 ? 'text-emerald-300' : 'text-red-300'
                    }`}
                  >
                    {summary.budgetDelta >= 0 ? '+' : ''}
                    {formatCurrencyShortBRL(summary.budgetDelta)}
                  </div>
                </div>
              </div>

              {/* Partidas disputadas */}
              <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.02] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white/70">
                    <CalendarMatchIcon className="h-3.5 w-3.5 text-[#F5C518]" aria-hidden="true" />
                    <span>Partidas Disputadas ({summary.matches.length})</span>
                  </span>
                </div>
                {summary.matches.length === 0 ? (
                  <p className="text-xs text-white/55">
                    Nenhuma partida oficial foi disputada durante o período.
                  </p>
                ) : (
                  <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                    {summary.matches.map((m) => (
                      <li
                        key={m.fixtureId}
                        className="flex items-center justify-between gap-2 rounded-[3px] border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] text-[10px] font-bold ${
                              m.outcome === 'V'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : m.outcome === 'D'
                                  ? 'bg-[#DC2626]/25 text-red-300'
                                  : 'bg-white/10 text-white/80'
                            }`}
                          >
                            {m.outcome}
                          </span>
                          <span className="truncate font-semibold text-white">
                            {m.isHome ? 'Casa' : 'Fora'} vs {m.opponentName}
                          </span>
                          <span className="hidden truncate text-[10px] text-white/50 sm:inline">
                            {m.competitionName}
                          </span>
                        </div>
                        <div className="tabular-nums shrink-0 font-bold text-white">
                          {m.userGoals} x {m.opponentGoals}
                          {m.penaltyScore ? (
                            <span className="ml-1 text-[10px] font-normal text-[#F5C518]">
                              ({m.penaltyScore})
                            </span>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Lesões e Propostas */}
              {(summary.injuries.length > 0 || summary.offersReceived > 0) && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.02] p-3">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-white/65">
                      <MedicalCrossIcon className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
                      <span>Departamento Médico ({summary.injuries.length})</span>
                    </div>
                    {summary.injuries.length === 0 ? (
                      <p className="text-xs text-white/50">Nenhuma nova lesão registrada.</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-white/80">
                        {summary.injuries.slice(0, 5).map((inj) => (
                          <li key={`${inj.day}-${inj.playerId}`} className="flex justify-between">
                            <span className="truncate">
                              {inj.playerName} {inj.isStarter ? '(Titular)' : ''}
                            </span>
                            <span className="tabular-nums text-red-300">{inj.days}d</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-[4px] border border-white/[0.08] bg-white/[0.02] p-3">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-white/65">
                      <TransferArrowsIcon
                        className="h-3.5 w-3.5 text-[#F5C518]"
                        aria-hidden="true"
                      />
                      <span>Movimentação de Mercado</span>
                    </div>
                    <p className="text-xs text-white/80">
                      {summary.offersReceived} proposta(s) recebida(s) no período
                      {summary.offersRejected > 0
                        ? ` · ${summary.offersRejected} recusada(s) automaticamente.`
                        : '.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rodapé de ações */}
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.08] bg-[#0D100E] px-4 py-3 sm:px-5">
          {!isActiveLive && !isCompletedReport && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-[4px] border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-white/80 transition-colors hover:bg-white/[0.09] hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => onStart(preset, draftConfig, { startMinimized: true })}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#F5C518]/45 bg-[#F5C518]/12 px-3.5 py-2 text-xs font-bold text-[#F5C518] transition-colors hover:bg-[#F5C518]/22"
              >
                <SkipForwardIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Iniciar em Segundo Plano</span>
              </button>
              <button
                type="button"
                onClick={() => onStart(preset, draftConfig, { startMinimized: false })}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#F5C518] px-4 py-2 text-xs font-bold text-[#121513] transition-transform hover:brightness-105 active:scale-[0.98]"
              >
                <PlayArrowIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Iniciar Simulação</span>
              </button>
            </>
          )}

          {isActiveLive && (
            <>
              <button
                type="button"
                onClick={onMinimize}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/[0.1]"
              >
                <SkipForwardIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Minimizar para Topo</span>
              </button>
              {isRunning ? (
                <button
                  type="button"
                  onClick={onPause}
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#F5C518]/45 bg-[#F5C518]/15 px-3.5 py-2 text-xs font-bold text-[#F5C518] transition-colors hover:bg-[#F5C518]/25"
                >
                  <PauseBarsIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pausar</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onResume}
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-emerald-500 px-3.5 py-2 text-xs font-bold text-[#121513] transition-colors hover:brightness-105"
                >
                  <PlayArrowIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retomar</span>
                </button>
              )}
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#DC2626] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:brightness-110"
              >
                <span>Reassumir Comando</span>
              </button>
            </>
          )}

          {isCompletedReport && summary && (
            <>
              <button
                type="button"
                onClick={() => {
                  onClearSummary();
                  onClose();
                }}
                className="rounded-[4px] border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-white/85 transition-colors hover:bg-white/[0.1]"
              >
                Fechar Relatório
              </button>
              {summary.pauseReason?.targetScreen && (
                <button
                  type="button"
                  onClick={() => {
                    const targetScreen = summary.pauseReason!.targetScreen!;
                    const targetIntent = summary.pauseReason!.targetIntent;
                    onClearSummary();
                    onClose();
                    onNavigateToEvent(targetScreen, targetIntent);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#F5C518] px-4 py-2 text-xs font-bold text-[#121513] transition-transform hover:brightness-105 active:scale-[0.98]"
                >
                  <span>Ir Direto ao Evento</span>
                  <ChevronRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
