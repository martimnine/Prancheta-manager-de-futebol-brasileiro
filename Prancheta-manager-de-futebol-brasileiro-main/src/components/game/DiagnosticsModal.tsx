import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="diagnostics-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
    >
      <div
        className="stadium-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5" style={{ color: '#6CC4F5' }} aria-hidden="true" />
            <div>
              <h2 id="diagnostics-modal-title" className="font-display text-lg font-bold uppercase">
                Diagnóstico &amp; Auditoria do Mundo
              </h2>
              <p className="font-mono text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                Temporada {state.seasonYear} · Dia {state.currentDay} · {state.clubs.length} clubes ·{' '}
                {state.fixtures.length} jogos
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar diagnóstico"
            onClick={onClose}
            className="focus-ring rounded p-1.5 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* Status Banner */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border p-3.5"
            style={{
              borderColor: report.valid ? 'rgba(74,222,128,0.4)' : 'rgba(214,102,102,0.45)',
              backgroundColor: report.valid ? 'rgba(21,122,58,0.18)' : 'rgba(155,28,28,0.2)',
            }}
          >
            <div className="flex items-center gap-2.5">
              {report.valid ? (
                <CheckCircle2 className="h-5 w-5" style={{ color: '#4ADE80' }} aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-5 w-5" style={{ color: '#D66666' }} aria-hidden="true" />
              )}
              <div>
                <div className="font-bold">
                  {report.valid
                    ? 'Integridade do mundo aprovada (0 falhas críticas/altas)'
                    : 'Inconsistências detectadas no estado da carreira'}
                </div>
                <div className="font-mono text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                  Críticos: {report.counts.critical} · Altos: {report.counts.high} · Médios:{' '}
                  {report.counts.medium} · Baixos: {report.counts.low}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setRefreshTick((t) => t + 1)}
                className="stadium-panel-alt focus-ring inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-semibold"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Revalidar</span>
              </button>
              <button
                type="button"
                onClick={handleSafeRepair}
                className="btn-action focus-ring inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-bold"
              >
                <Wrench className="h-3 w-3" aria-hidden="true" />
                <span>Reparo Seguro</span>
              </button>
              <button
                type="button"
                onClick={handleExportReport}
                className="stadium-panel-alt focus-ring inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-semibold"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                <span>Exportar JSON</span>
              </button>
            </div>
          </div>

          {repairMsg && (
            <div className="stadium-panel-alt px-3 py-2 font-mono text-[11px]" style={{ color: '#6CC4F5' }}>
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
                className="rounded px-2.5 py-1 font-mono text-[11px] font-bold uppercase"
                style={
                  sevFilter === s
                    ? { backgroundColor: '#6CC4F5', color: '#0B1220' }
                    : { backgroundColor: 'rgba(11,18,32,0.6)', color: '#D9E2EA' }
                }
              >
                {s === 'all' ? `Todos (${report.errors.length})` : `${s} (${report.counts[s]})`}
              </button>
            ))}
          </div>

          {/* Error List */}
          {filtered.length === 0 ? (
            <div className="stadium-panel-alt p-6 text-center" style={{ color: 'var(--color-text-secondary)' }}>
              Nenhuma anomalia encontrada neste filtro. Todos os invariantes esportivos, financeiros e de perfil estão íntegros.
            </div>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((err, idx) => (
                <div
                  key={`${err.code}-${err.entityId}-${idx}`}
                  className="stadium-panel-alt flex items-start gap-2.5 p-3"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: SEVERITY_COLORS[err.severity] }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="font-bold uppercase" style={{ color: SEVERITY_COLORS[err.severity] }}>
                        {err.severity}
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
  );
}
