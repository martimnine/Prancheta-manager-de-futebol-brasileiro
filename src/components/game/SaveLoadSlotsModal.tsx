import { useEffect, useRef, useState } from 'react';
import {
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
  deleteSaveBySlotKey,
  exportSaveJson,
  getSlotMapSync,
  importSaveJson,
  saveGameToSlot,
  syncIndexedDbSlotsToLocal,
} from '../../game/storage';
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
  { key: 'auto', label: 'Automático', desc: 'Atualizado diariamente e pós-rodada' },
  { key: 'slot-1', label: 'Slot Manual 1', desc: 'Carreira principal ou ponto de controle' },
  { key: 'slot-2', label: 'Slot Manual 2', desc: 'Alternativo para testes táticos' },
  { key: 'slot-3', label: 'Slot Manual 3', desc: 'Backup pré-janela de transferências' },
  { key: 'slot-4', label: 'Slot Manual 4', desc: 'Arquivo histórico / fim de temporada' },
];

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
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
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

  const refreshSlots = async () => {
    setSlotMap(getSlotMapSync());
    const synced = await syncIndexedDbSlotsToLocal();
    setSlotMap(synced);
  };

  const handleSaveInto = (slotKey: SlotKey) => {
    if (!currentState) return;
    const saved = saveGameToSlot(slotKey, currentState);
    setConfirmOverwrite(null);
    setFeedback(`Salvo em ${SLOT_DEFS.find((s) => s.key === slotKey)?.label ?? slotKey} (IndexedDB).`);
    void refreshSlots();
    onSavedSlot?.(saved, SLOT_DEFS.find((s) => s.key === slotKey)?.label ?? slotKey);
  };

  const handleExport = (st: GameState) => {
    const raw = exportSaveJson(st);
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prancheta-${st.userClubId}-r${st.currentRound}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const txt = await file.text();
    const res = importSaveJson(txt, 'slot-1');
    if (res.error) {
      setFeedback(res.error);
    } else if (res.state) {
      setFeedback('Save JSON importado para o Slot Manual 1.');
      await refreshSlots();
    }
    e.target.value = '';
  };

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
            4 slots manuais + auto-save local em IndexedDB com backup JSON.
          </span>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="stadium-panel-alt focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-semibold hover:brightness-110"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Importar JSON</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className="mt-3 flex items-center gap-2 rounded border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="mt-4 max-h-[60vh] space-y-2.5 overflow-y-auto pr-1">
          {SLOT_DEFS.map((slot) => {
            const st = slotMap[slot.key];
            const club = st?.clubs.find((c) => c.id === st.userClubId);
            const isOverwriting = confirmOverwrite === slot.key;
            const isDeleting = confirmDelete === slot.key;

            return (
              <div key={slot.key} className="stadium-panel-alt p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold uppercase tracking-wide">
                        {slot.label}
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase"
                        style={{
                          backgroundColor: st ? 'rgba(21, 122, 58, 0.25)' : 'rgba(255,255,255,0.08)',
                          color: st ? '#6EE7B7' : 'var(--color-text-secondary)',
                        }}
                      >
                        {st ? `v${st.version ?? '1.4'} · Íntegro` : 'Vazio'}
                      </span>
                    </div>

                    {st ? (
                      <div className="mt-1 font-mono text-[11px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                        <strong style={{ color: 'var(--color-text-primary)' }}>
                          {club?.name ?? 'Clube'}
                        </strong>{' '}
                        · Téc. {st.coach.name} · R{st.currentRound}/{st.totalRounds} ·{' '}
                        {formatCareerDate(st.currentDay, st.seasonYear)}
                      </div>
                    ) : (
                      <div className="mt-1 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                        {slot.desc}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {mode === 'save_or_load' && currentState && slot.key !== 'auto' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (st) setConfirmOverwrite(slot.key);
                          else handleSaveInto(slot.key);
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
                          onClick={() => handleExport(st)}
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
                        onClick={() => handleSaveInto(slot.key)}
                        className="btn-action rounded px-3 py-1 font-bold"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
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
                        onClick={() => {
                          deleteSaveBySlotKey(slot.key);
                          setConfirmDelete(null);
                          setFeedback(`${slot.label} removido.`);
                          void refreshSlots();
                        }}
                        className="btn-danger rounded px-3 py-1 font-bold"
                      >
                        Apagar
                      </button>
                      <button
                        type="button"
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
