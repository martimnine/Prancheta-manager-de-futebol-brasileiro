import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FolderOpen,
  HardDrive,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  buildSaveFileName,
  deleteSaveBySlotKeyConfirmed,
  exportSaveJson,
  exportUnreadableSlot,
  findFreeManualSlot,
  getSlotMapSync,
  getStorageHealth,
  importParsedSave,
  MANUAL_SLOT_KEYS,
  parseSaveJson,
  saveGameToSlotConfirmed,
  subscribeStorageHealth,
  syncIndexedDbSlotsToLocal,
  type SaveWriteResult,
} from '../../game/storage';
import { describeExportResult, exportJsonFile, isNativeApp } from '../../platform/exportFile';
import type { GameState, SlotKey } from '../../game/types';
import { formatCareerDate } from '../../game/worldGenerator';

interface SaveLoadSlotsModalProps {
  isOpen: boolean;
  mode: 'load' | 'save_or_load';
  currentState?: GameState | null;
  onClose: () => void;
  onLoadedState: (state: GameState) => void;
  onSavedSlot?: (updated: GameState, label: string) => void;
}

const SLOT_DEFS: Array<{ key: SlotKey; label: string; desc: string }> = [
  { key: 'auto', label: 'Automático', desc: 'Atualizado a cada ação da carreira' },
  { key: 'slot-1', label: 'Slot Manual 1', desc: 'Carreira principal ou ponto de controle' },
  { key: 'slot-2', label: 'Slot Manual 2', desc: 'Alternativo para testes táticos' },
  { key: 'slot-3', label: 'Slot Manual 3', desc: 'Backup pré-janela de transferências' },
  { key: 'slot-4', label: 'Slot Manual 4', desc: 'Arquivo histórico / fim de temporada' },
];

const slotLabel = (key: SlotKey) => SLOT_DEFS.find((s) => s.key === key)?.label ?? key;

function describeSave(st: GameState): string {
  const club = st.clubs.find((c) => c.id === st.userClubId);
  return `${club?.name ?? 'Clube'} · R${st.currentRound}/${st.totalRounds} · ${formatCareerDate(st.currentDay, st.seasonYear)}`;
}

const backendLabel = (result: SaveWriteResult) => (result.backend === 'local' ? 'armazenamento local' : 'IndexedDB');

export function SaveLoadSlotsModal({
  isOpen,
  mode,
  currentState,
  onClose,
  onLoadedState,
  onSavedSlot,
}: SaveLoadSlotsModalProps) {
  const [slotMap, setSlotMap] = useState<Record<SlotKey, GameState | null>>(() =>
    getSlotMapSync()
  );
  const [confirmOverwrite, setConfirmOverwrite] = useState<SlotKey | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SlotKey | null>(null);
  const [feedback, setFeedbackState] = useState<{ text: string; error: boolean } | null>(null);
  const [pendingImport, setPendingImport] = useState<GameState | null>(null);
  const [importTarget, setImportTarget] = useState<SlotKey | ''>('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const health = useSyncExternalStore(subscribeStorageHealth, getStorageHealth, getStorageHealth);
  const setFeedback = (text: string | null, error = false) => setFeedbackState(text ? { text, error } : null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedbackState(null);
    setPendingImport(null);
    setConfirmOverwrite(null);
    setConfirmDelete(null);
    setSlotMap(getSlotMapSync());
    void syncIndexedDbSlotsToLocal().then((synced) => {
      setSlotMap(synced);
    });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isProtected = (key: SlotKey) => health.unreadable.some((item) => item.slotKey === key);
  // Sem autosave próprio, o mapa mostra um slot manual em `auto`; esse espelho não é um save separado.
  const realAuto = slotMap.auto && (slotMap.auto.slotKey ?? 'auto') === 'auto' ? slotMap.auto : null;
  const targetOccupied = importTarget !== '' && Boolean(slotMap[importTarget]);

  const refreshSlots = async () => {
    setSlotMap(getSlotMapSync());
    const synced = await syncIndexedDbSlotsToLocal();
    setSlotMap(synced);
  };

  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveInto = (slotKey: SlotKey) =>
    run(async () => {
      if (!currentState) return;
      setConfirmOverwrite(null);
      setFeedback('Salvando...');
      const result = await saveGameToSlotConfirmed(slotKey, currentState);
      await refreshSlots();
      if (!result.ok || !result.state) {
        setFeedback(result.error ?? 'Não foi possível salvar.', true);
        return;
      }
      setFeedback(`Salvo em ${slotLabel(slotKey)} (${backendLabel(result)}).`);
      onSavedSlot?.(result.state, slotLabel(slotKey));
    });

  const handleDelete = (slotKey: SlotKey) =>
    run(async () => {
      setConfirmDelete(null);
      const result = await deleteSaveBySlotKeyConfirmed(slotKey);
      await refreshSlots();
      if (result.ok) setFeedback(`${slotLabel(slotKey)} removido.`);
      else setFeedback(result.error ?? 'Não foi possível apagar o save.', true);
    });

  const handleExport = (fileName: string, content: () => string) =>
    run(async () => {
      const result = await exportJsonFile(fileName, content);
      setFeedback(describeExportResult(result), result.status === 'error');
    });

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    await run(async () => {
      try {
        const parsed = parseSaveJson(await file.text());
        if (!parsed.state) {
          setPendingImport(null);
          setFeedback(parsed.error ?? 'Não foi possível ler o arquivo.', true);
          return;
        }
        setFeedback(null);
        setPendingImport(parsed.state);
        setImportTarget(findFreeManualSlot(slotMap) ?? '');
      } catch {
        setFeedback('Não foi possível ler o arquivo selecionado.', true);
      } finally {
        input.value = '';
      }
    });
  };

  const handleConfirmImport = () =>
    run(async () => {
      if (!pendingImport || importTarget === '') return;
      const result = await importParsedSave(pendingImport, importTarget, { overwrite: targetOccupied });
      await refreshSlots();
      if (!result.ok) {
        setFeedback(result.error ?? 'Não foi possível importar o save.', true);
        return;
      }
      setPendingImport(null);
      setFeedback(`Save importado para ${slotLabel(importTarget)}. Use Carregar para jogar.`);
    });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="slots-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="stadium-panel game-scrollbar max-h-[92dvh] w-full max-w-2xl overflow-y-auto p-5 sm:max-h-[85vh]"
        style={{ boxShadow: 'var(--shadow-float)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4" style={{ color: 'var(--color-info)' }} aria-hidden="true" />
            <h2 id="slots-modal-title" className="font-display text-lg font-bold uppercase tracking-wide">
              Salvar e Carregar · IndexedDB Offline
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fechar gerenciador de slots"
            onClick={onClose}
            className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 text-xs">
          <span style={{ color: 'var(--color-text-secondary)' }}>
            O progresso vai só para o Automático. Os 4 slots manuais guardam pontos de retorno.
          </span>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept={isNativeApp() ? undefined : '.json,application/json'}
              data-testid="import-save-input"
              onChange={handleImport}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="stadium-panel-alt focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-semibold hover:brightness-110 sm:min-h-0"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Importar JSON</span>
            </button>
          </div>
        </div>

        {health.readError && (
          <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-red-400/40 bg-red-500/15 px-3 py-2 text-xs font-semibold text-red-200">
            <span>{health.readError}</span>
            <button type="button" onClick={() => void run(refreshSlots)} className="stadium-panel rounded px-3 py-1.5 font-bold">
              Tentar novamente
            </button>
          </div>
        )}

        {feedback && (
          <div
            role={feedback.error ? 'alert' : 'status'}
            className={`mt-3 flex items-center gap-2 rounded border px-3 py-2 text-xs font-semibold ${
              feedback.error
                ? 'border-red-400/40 bg-red-500/15 text-red-200'
                : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {feedback.error ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0 break-words">{feedback.text}</span>
          </div>
        )}

        {pendingImport && (
          <div role="group" aria-label="Destino da importação" className="mt-3 space-y-2.5 rounded border border-sky-400/40 bg-sky-500/10 p-3 text-xs">
            <p className="font-semibold">Importar: {describeSave(pendingImport)}</p>
            <label className="flex flex-col gap-1.5 font-semibold">
              Slot de destino
              <select
                value={importTarget}
                onChange={(e) => setImportTarget(e.target.value as SlotKey | '')}
                className="stadium-panel min-h-[44px] w-full px-2.5 py-1.5 text-xs sm:min-h-[36px]"
              >
                <option value="" disabled>
                  Escolha um slot
                </option>
                {MANUAL_SLOT_KEYS.filter((key) => !isProtected(key)).map((key) => {
                  const existing = slotMap[key];
                  return (
                    <option key={key} value={key}>
                      {slotLabel(key)} — {existing ? `ocupado (${describeSave(existing)})` : 'vazio'}
                    </option>
                  );
                })}
              </select>
            </label>
            {targetOccupied && (
              <p className="font-semibold text-amber-200">
                {slotLabel(importTarget as SlotKey)} será substituído e o save anterior será perdido.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || importTarget === ''}
                onClick={() => void handleConfirmImport()}
                className={`${targetOccupied ? 'btn-action' : 'btn-confirm'} focus-ring min-h-[44px] rounded px-3 py-1.5 font-bold disabled:opacity-50 sm:min-h-0`}
              >
                {targetOccupied ? 'Substituir e importar' : 'Importar'}
              </button>
              <button
                type="button"
                data-back-close=""
                onClick={() => setPendingImport(null)}
                className="stadium-panel focus-ring min-h-[44px] rounded px-3 py-1.5 font-semibold sm:min-h-0"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 max-h-[60vh] space-y-2.5 overflow-y-auto pr-1">
          {SLOT_DEFS.map((slot) => {
            const broken = health.unreadable.find((item) => item.slotKey === slot.key);
            const st = broken ? null : slot.key === 'auto' ? realAuto : slotMap[slot.key];
            const club = st?.clubs.find((c) => c.id === st.userClubId);
            const isOverwriting = confirmOverwrite === slot.key;
            const isDeleting = confirmDelete === slot.key;

            return (
              <div key={slot.key} data-slot={slot.key} className="stadium-panel-alt p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold uppercase tracking-wide">
                        {slot.label}
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase"
                        style={{
                          backgroundColor: broken ? 'rgba(220, 38, 38, 0.25)' : st ? 'rgba(21, 122, 58, 0.25)' : 'rgba(255,255,255,0.08)',
                          color: broken ? '#FCA5A5' : st ? '#6EE7B7' : 'var(--color-text-secondary)',
                        }}
                      >
                        {broken ? 'Ilegível' : st ? `v${st.version ?? '1.4'} · Íntegro` : 'Vazio'}
                      </span>
                    </div>

                    {st ? (
                      <div className="mt-1 font-mono text-[11px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                        <strong style={{ color: 'var(--color-text-primary)' }}>
                          {club?.name ?? 'Clube'}
                        </strong>{' '}
                        · Téc. {st.coach?.name ?? 'Técnico'} · R{st.currentRound}/{st.totalRounds} ·{' '}
                        {formatCareerDate(st.currentDay, st.seasonYear)}
                      </div>
                    ) : (
                      <div className="mt-1 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                        {broken ? `Preservado sem alterações. ${broken.reason}` : slot.desc}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {mode === 'save_or_load' && currentState && slot.key !== 'auto' && !broken && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (st) setConfirmOverwrite(slot.key);
                          else void handleSaveInto(slot.key);
                        }}
                        className="btn-action focus-ring inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1.5 font-bold"
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{st ? 'Sobrescrever' : 'Salvar aqui'}</span>
                      </button>
                    )}

                    {st && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onLoadedState(st);
                            onClose();
                          }}
                          className="btn-confirm focus-ring inline-flex items-center gap-1 rounded-[4px] px-3 py-1.5 font-bold"
                        >
                          <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Carregar</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Exportar ${slot.label}`}
                          disabled={busy}
                          onClick={() => void handleExport(buildSaveFileName(st), () => exportSaveJson(st))}
                          className="focus-ring rounded p-1.5 hover:bg-white/10"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Limpar ${slot.label}`}
                          onClick={() => setConfirmDelete(slot.key)}
                          className="focus-ring rounded p-1.5 hover:bg-white/10"
                          style={{ color: 'var(--color-danger)' }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}

                    {broken && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Exportar ${slot.label}`}
                          onClick={() =>
                            void handleExport(`prancheta-${slot.key}-ilegivel.json`, () => exportUnreadableSlot(slot.key) ?? '')
                          }
                          className="focus-ring rounded p-1.5 hover:bg-white/10"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Limpar ${slot.label}`}
                          onClick={() => setConfirmDelete(slot.key)}
                          className="focus-ring rounded p-1.5 hover:bg-white/10"
                          style={{ color: 'var(--color-danger)' }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isOverwriting && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-amber-400/40 bg-amber-500/10 p-2.5">
                    <span className="font-semibold text-amber-200">
                      Sobrescrever {slot.label}? Os dados salvos anteriormente neste slot serão perdidos.
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveInto(slot.key)}
                        className="btn-action rounded px-3 py-1 font-bold"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        data-back-close=""
                        onClick={() => setConfirmOverwrite(null)}
                        className="stadium-panel rounded px-3 py-1 font-semibold"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                {isDeleting && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-red-400/40 bg-red-500/10 p-2.5">
                    <span className="font-semibold text-red-200">
                      Apagar permanentemente o save de {slot.label}?
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDelete(slot.key)}
                        className="btn-danger rounded px-3 py-1 font-bold"
                      >
                        Apagar
                      </button>
                      <button
                        type="button"
                        data-back-close=""
                        onClick={() => setConfirmDelete(null)}
                        className="stadium-panel rounded px-3 py-1 font-semibold"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
