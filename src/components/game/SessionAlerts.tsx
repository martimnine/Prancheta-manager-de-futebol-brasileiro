import { useEffect, useState, useSyncExternalStore } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { subscribeSimulationErrors } from '../../game/saveRecovery';
import {
  buildSaveFileName,
  exportSaveJson,
  getStorageHealth,
  listSaveSummaries,
  subscribeSlotChanges,
  subscribeStorageHealth,
  syncIndexedDbSlotsToLocal,
} from '../../game/storage';
import type { GameState, SaveSlotSummary } from '../../game/types';
import { describeExportResult, exportJsonFile } from '../../platform/exportFile';

interface SessionAlertsProps {
  liveState: GameState | null;
  onSummariesChange: (summaries: SaveSlotSummary[]) => void;
  onOpenSlots?: () => void;
}

const actionClass =
  'focus-ring min-h-[44px] rounded-[6px] border border-white/25 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20 sm:min-h-[36px]';

/** Avisos persistentes de falha ao salvar, ler saves ou simular. */
export function SessionAlerts({ liveState, onSummariesChange, onOpenSlots }: SessionAlertsProps) {
  const health = useSyncExternalStore(subscribeStorageHealth, getStorageHealth, getStorageHealth);
  const [simError, setSimError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => subscribeSimulationErrors(setSimError), []);
  useEffect(() => subscribeSlotChanges(() => onSummariesChange(listSaveSummaries())), [onSummariesChange]);

  const unreadable = health.unreadable.length;
  const storageMessage =
    health.readError ??
    health.writeError ??
    (unreadable > 0
      ? unreadable === 1
        ? 'Um save não pôde ser lido e foi preservado. Veja em Salvar e Carregar.'
        : `${unreadable} saves não puderam ser lidos e foram preservados. Veja em Salvar e Carregar.`
      : null);

  useEffect(() => {
    if (!storageMessage) setDismissed(null);
  }, [storageMessage]);

  const message = simError ?? (storageMessage !== dismissed ? storageMessage : null);
  if (!message) return null;

  const handleExport = async () => {
    if (!liveState) return;
    const result = await exportJsonFile(buildSaveFileName(liveState), () => exportSaveJson(liveState));
    setNote(describeExportResult(result));
  };

  return (
    <div
      role="alert"
      data-testid="session-alert"
      className="fixed left-1/2 top-[64px] z-[80] w-[calc(100vw-24px)] max-w-lg -translate-x-1/2 rounded-[10px] border border-amber-400/60 bg-[#1F1608] p-3 text-xs text-amber-100 shadow-[0_12px_32px_rgba(0,0,0,0.6)]"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-relaxed">{message}</p>
          {note && <p className="mt-1 break-words text-white/80">{note}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {health.readError && !simError && (
              <button
                type="button"
                className={actionClass}
                onClick={() => {
                  void syncIndexedDbSlotsToLocal().then(() => onSummariesChange(listSaveSummaries()));
                }}
              >
                Tentar novamente
              </button>
            )}
            {liveState && (
              <button type="button" className={actionClass} onClick={() => void handleExport()}>
                Exportar JSON
              </button>
            )}
            {onOpenSlots && !simError && (
              <button
                type="button"
                className={actionClass}
                onClick={() => {
                  setDismissed(storageMessage);
                  onOpenSlots();
                }}
              >
                Abrir slots
              </button>
            )}
          </div>
        </div>
        <button
          type="button"
          aria-label="Dispensar aviso"
          onClick={() => {
            setNote(null);
            if (simError) setSimError(null);
            else setDismissed(storageMessage);
          }}
          className="focus-ring -m-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded hover:bg-white/10"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
