import { useEffect, useRef, useState } from 'react';
import {
  CheckCircleIcon,
  ExportFileIcon,
  FolderOpenIcon,
  SaveDiskIcon,
  TrashBinIcon,
} from './PranchetaIcons';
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
  { key: 'slot-1', label: 'Gravação Manual 1', desc: 'Carreira principal ou ponto de controle' },
  { key: 'slot-2', label: 'Gravação Manual 2', desc: 'Alternativa para testes táticos' },
  { key: 'slot-3', label: 'Gravação Manual 3', desc: 'Cópia antes da janela de transferências' },
  { key: 'slot-4', label: 'Gravação Manual 4', desc: 'Arquivo histórico de fim de temporada' },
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
    setFeedback(`Carreira salva em ${SLOT_DEFS.find((s) => s.key === slotKey)?.label ?? slotKey}.`);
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
      setFeedback('Arquivo de carreira importado para a Gravação Manual 1.');
      await refreshSlots();
    }
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="slots-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-[3px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="newsprint-frontpage game-scrollbar max-h-[92dvh] w-full max-w-[660px] overflow-y-auto border-2 border-[#1A1A1A] px-5 py-5 text-[#1A1A1A] sm:px-7 sm:py-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Arquivo de Carreira + Filete Duplo */}
        <header className="newsprint-double-rule mb-5 flex items-start justify-between gap-3 pb-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
              ARQUIVO DE CARREIRA
            </p>
            <h2
              id="slots-modal-title"
              className="font-display mt-0.5 text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#1A1A1A] sm:text-[28px]"
            >
              SALVAR E CARREGAR CARREIRA
            </h2>
          </div>

          <button
            type="button"
            aria-label="Fechar gerenciador de gravações"
            onClick={onClose}
            className="focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[#1A1A1A] bg-transparent text-sm font-bold text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>

        {/* Subtítulo + Botão Importar Arquivo */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 text-xs">
          <p className="max-w-md leading-relaxed text-[#1A1A1A]/75">
            4 gravações manuais e salvamento automático local, com cópia em arquivo.
          </p>
          <div className="shrink-0">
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
              className="focus-ring inline-flex min-h-[36px] items-center gap-1.5 border border-[#1A1A1A] bg-transparent px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-widest text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
            >
              <span aria-hidden="true">↑</span>
              <span>IMPORTAR ARQUIVO</span>
            </button>
          </div>
        </div>

        {/* Faixa de Aviso de Estado Editorial (#E0D5C1) */}
        {feedback && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2 border border-[#1A1A1A] bg-[#E0D5C1] px-3.5 py-2.5 text-xs font-medium text-[#1A1A1A]"
          >
            <CheckCircleIcon className="h-4 w-4 shrink-0 text-[#1A1A1A]" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Lista de 5 Slots separados por filetes finos 1px */}
        <div className="divide-y divide-[#1A1A1A]/20 border-t border-b border-[#1A1A1A]/25">
          {SLOT_DEFS.map((slot) => {
            const st = slotMap[slot.key];
            const club = st?.clubs.find((c) => c.id === st.userClubId);
            const isOverwriting = confirmOverwrite === slot.key;
            const isDeleting = confirmDelete === slot.key;
            const hasAlert = isOverwriting || isDeleting;

            return (
              <div
                key={slot.key}
                className={`border-l-[3px] px-3 py-3.5 text-xs transition-colors sm:px-3.5 ${
                  hasAlert
                    ? 'border-l-[#C0392B] bg-[#DFD3C0]/80'
                    : st
                      ? 'border-l-transparent hover:border-l-[#C0392B] hover:bg-[#DFD3C0]/55'
                      : 'border-l-transparent hover:border-l-[#1A1A1A] hover:bg-[#1A1A1A]/[0.03]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-extrabold uppercase tracking-[0.02em] text-[#1A1A1A]">
                        {slot.label}
                      </span>
                      <span
                        className="border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest tabular-nums"
                        style={
                          st
                            ? {
                                borderColor: '#C0392B',
                                backgroundColor: 'rgba(192, 57, 43, 0.08)',
                                color: '#C0392B',
                              }
                            : {
                                borderColor: 'rgba(26, 26, 26, 0.45)',
                                color: 'rgba(26, 26, 26, 0.72)',
                              }
                        }
                      >
                        {st ? `R${st.currentRound}/${st.totalRounds} · ${formatCareerDate(st.currentDay, st.seasonYear)}` : 'VAZIO'}
                      </span>
                    </div>

                    {st ? (
                      <div className="mt-1 text-[12px] tabular-nums text-[#1A1A1A]/75">
                        <strong className="font-bold text-[#1A1A1A]">
                          {club?.name ?? 'Clube'}
                        </strong>{' '}
                        · Téc. {st.coach.name} · v{st.version ?? '1.4'}
                      </div>
                    ) : (
                      <div className="mt-1 text-[12px] text-[#1A1A1A]/70">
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
                        className="focus-ring inline-flex min-h-[34px] items-center gap-1.5 border border-[#1A1A1A] bg-transparent px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
                      >
                        <SaveDiskIcon className="h-3.5 w-3.5" aria-hidden="true" />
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
                          className="focus-ring inline-flex min-h-[34px] items-center gap-1.5 bg-[#1A1A1A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E8DFCE] transition-colors hover:bg-[#C0392B]"
                        >
                          <FolderOpenIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Carregar</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Exportar ${slot.label}`}
                          title={`Exportar ${slot.label}`}
                          onClick={() => handleExport(st)}
                          className="focus-ring inline-flex h-[34px] w-[34px] items-center justify-center border border-[#1A1A1A]/35 text-[#1A1A1A] transition-colors hover:border-[#1A1A1A] hover:bg-[#1A1A1A]/10"
                        >
                          <ExportFileIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Limpar ${slot.label}`}
                          title={`Remover ${slot.label}`}
                          onClick={() => setConfirmDelete(slot.key)}
                          className="focus-ring inline-flex h-[34px] w-[34px] items-center justify-center border border-[#C0392B]/45 text-[#C0392B] transition-colors hover:bg-[#C0392B] hover:text-[#E8DFCE]"
                        >
                          <TrashBinIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isOverwriting && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border border-[#1A1A1A] bg-[#E0D5C1] p-2.5">
                    <span className="font-semibold text-[#1A1A1A]">
                      Sobrescrever {slot.label}? Os dados salvos anteriormente serão substituídos.
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveInto(slot.key)}
                        className="focus-ring bg-[#1A1A1A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E8DFCE] hover:bg-[#C0392B]"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmOverwrite(null)}
                        className="focus-ring border border-[#1A1A1A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A] hover:bg-[#1A1A1A]/10"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                {isDeleting && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border border-[#C0392B] bg-[#C0392B]/10 p-2.5">
                    <span className="font-semibold text-[#1A1A1A]">
                      Apagar permanentemente os dados de {slot.label}?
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
                        className="focus-ring bg-[#C0392B] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E8DFCE] hover:bg-[#1A1A1A]"
                      >
                        Apagar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(null)}
                        className="focus-ring border border-[#1A1A1A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A] hover:bg-[#1A1A1A]/10"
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
