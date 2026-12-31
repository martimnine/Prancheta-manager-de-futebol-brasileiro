import { createPortal } from 'react-dom';
import { useMemo, useState } from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CloseCrossIcon,
  DiagnosticsPulseIcon,
  ExportFileIcon,
  RefreshCycleIcon,
  ShieldAlertIcon,
  ToolWrenchIcon,
} from './PranchetaIcons';
import type { GameState } from '../../game/types';
import {
  repairGameWorldSafe,
  validateGameWorld,
  type ValidationSeverity,
} from '../../game/worldValidator';

interface DiagnosticsModalProps {
  isOpen: boolean;
  state: GameState;
  onApplyRepairedState: (next: GameState, note: string) => void;
  onClose: () => void;
}

const SEVERITY_COLORS: Record<ValidationSeverity, string> = {
  critical: '#D66666',
  high: '#F97316',
  medium: '#FFC53D',
  low: '#6CC4F5',
};

const SEVERITY_LABELS: Record<ValidationSeverity, string> = {
  critical: 'Crítico',
  high: 'Alto',
  medium: 'Médio',
  low: 'Baixo',
};

export function DiagnosticsModal({
  isOpen,
  state,
  onApplyRepairedState,
  onClose,
}: DiagnosticsModalProps) {
  const [refreshTick, setRefreshTick] = useState(0);
  const [sevFilter, setSevFilter] = useState<'all' | ValidationSeverity>('all');
  const [repairMsg, setRepairMsg] = useState<string | null>(null);

  const report = useMemo(() => {
    void refreshTick;
    return validateGameWorld(state);
  }, [state, refreshTick]);

  if (!isOpen) return null;

  const filtered = report.errors.filter((e) => sevFilter === 'all' || e.severity === sevFilter);

  const handleExportReport = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prancheta-diagnostico-t${state.seasonYear}-d${state.currentDay}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSafeRepair = () => {
    const res = repairGameWorldSafe(state);
    if (res.repairedFields.length === 0) {
      setRepairMsg('Nenhum campo seguro precisou de reparo automático.');
    } else {
      onApplyRepairedState(res.state, `Reparo seguro aplicado (${res.repairedFields.length} ajustes)`);
      setRepairMsg(`Reparo seguro concluído: ${res.repairedFields.join(', ')}.`);
      setRefreshTick((t) => t + 1);
    }
  };

  return createPortal(
    (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="diagnostics-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
    >
      <div
        className="stadium-panel flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2.5">
            <DiagnosticsPulseIcon className="h-5 w-5" style={{ color: '#6CC4F5' }} aria-hidden="true" />
            <div>
              <h2 id="diagnostics-modal-title" className="font-display text-lg font-bold uppercase">
                Diagnóstico e Auditoria da Carreira
              </h2>
              <p className="text-[11px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                Temporada {state.seasonYear} · Dia {state.currentDay} · {state.clubs.length} clubes ·{' '}
                {state.fixtures.length} jogos
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar diagnóstico"
            onClick={onClose}
            className="focus-ring inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[9px] p-1.5 hover:bg-white/10 sm:min-h-0 sm:min-w-0"
          >
            <CloseCrossIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs sm:p-5">
          {/* Status Banner */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border p-3.5"
            style={{
              borderColor: report.valid ? 'rgba(74,222,128,0.4)' : 'rgba(214,102,102,0.45)',
              backgroundColor: report.valid ? 'rgba(21,122,58,0.18)' : 'rgba(155,28,28,0.2)',
            }}
          >
            <div className="flex items-center gap-2.5">
              {report.valid ? (
                <CheckCircleIcon className="h-5 w-5" style={{ color: '#4ADE80' }} aria-hidden="true" />
              ) : (
                <ShieldAlertIcon className="h-5 w-5" style={{ color: '#D66666' }} aria-hidden="true" />
              )}
              <div>
                <div className="font-bold">
                  {report.valid
                    ? 'Integridade da carreira aprovada (0 falhas críticas ou altas)'
                    : 'Inconsistências detectadas no estado da carreira'}
                </div>
                <div className="text-[11px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                  Críticos: {report.counts.critical} · Altos: {report.counts.high} · Médios:{' '}
                  {report.counts.medium} · Baixos: {report.counts.low}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setRefreshTick((t) => t + 1)}
                className="stadium-panel-alt focus-ring inline-flex min-h-[38px] items-center gap-1 rounded-[9px] px-2.5 py-1.5 font-semibold sm:min-h-0"
              >
                <RefreshCycleIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Revalidar</span>
              </button>
              <button
                type="button"
                onClick={handleSafeRepair}
                className="btn-action focus-ring inline-flex min-h-[38px] items-center gap-1 rounded-[9px] px-2.5 py-1.5 font-bold sm:min-h-0"
              >
                <ToolWrenchIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reparo Seguro</span>
              </button>
              <button
                type="button"
                onClick={handleExportReport}
                className="stadium-panel-alt focus-ring inline-flex min-h-[38px] items-center gap-1 rounded-[9px] px-2.5 py-1.5 font-semibold sm:min-h-0"
              >
                <ExportFileIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exportar relatório</span>
              </button>
            </div>
          </div>

          {repairMsg && (
            <div className="stadium-panel-alt px-3 py-2 text-[11px] tabular-nums" style={{ color: '#6CC4F5' }}>
              {repairMsg}
            </div>
          )}

          {/* Severity Filters */}
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'critical', 'high', 'medium', 'low'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSevFilter(s)}
                className="min-h-[34px] rounded-[3px] border border-white/[0.08] px-2.5 py-1 text-[11px] font-bold uppercase tabular-nums sm:min-h-0"
                style={
                  sevFilter === s
                    ? { backgroundColor: '#A9C7FF', color: '#111412', borderColor: '#A9C7FF' }
                    : { backgroundColor: '#151816', color: '#D8DDD9' }
                }
              >
                {s === 'all' ? `Todos (${report.errors.length})` : `${SEVERITY_LABELS[s]} (${report.counts[s]})`}
              </button>
            ))}
          </div>

          {/* Error List */}
          {filtered.length === 0 ? (
            <div className="stadium-panel-alt p-6 text-center" style={{ color: 'var(--color-text-secondary)' }}>
              Nenhuma anomalia encontrada neste filtro. Todos os dados esportivos, financeiros e de perfil estão íntegros.
            </div>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((err, idx) => (
                <div
                  key={`${err.code}-${err.entityId}-${idx}`}
                  className="stadium-panel-alt flex items-start gap-2.5 p-3"
                >
                  <AlertTriangleIcon
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: SEVERITY_COLORS[err.severity] }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                      <span className="font-bold uppercase" style={{ color: SEVERITY_COLORS[err.severity] }}>
                        {SEVERITY_LABELS[err.severity]}
                      </span>
                      <span>{err.code}</span>
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        [{err.entityType}:{err.entityId}]
                      </span>
                    </div>
                    <div className="mt-0.5">{err.message}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
    ),
    document.body,
  );
}
