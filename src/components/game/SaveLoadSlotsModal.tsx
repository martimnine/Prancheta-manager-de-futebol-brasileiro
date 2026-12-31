import { createPortal } from 'react-dom';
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
  const [visualViewport, setVisualViewport] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSlotMap(getSlotMapSync());
    void syncIndexedDbSlotsToLocal().then((synced) => {
      setSlotMap(synced);
    });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const viewport = window.visualViewport;
    const updateViewport = () => {
      setVisualViewport({
        top: viewport?.offsetTop ?? 0,
        height: viewport?.height ?? window.innerHeight,
      });
    };
    updateViewport();
    viewport?.addEventListener('resize', updateViewport);
    viewport?.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    return () => {
      viewport?.removeEventListener('resize', updateViewport);
      viewport?.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
    };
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
    const manualSlots: SlotKey[] = ['slot-1', 'slot-2', 'slot-3', 'slot-4'];
    const freeSlot = manualSlots.find((key) => !slotMap[key]);
    let targetSlot: SlotKey = freeSlot ?? 'slot-1';
    if (!freeSlot) {
      const ok = window.confirm(
        'Todas as 4 gravações manuais estão ocupadas. Deseja substituir a Gravação Manual 1 pelo arquivo importado?'
      );
      if (!ok) {
        e.target.value = '';
        return;
      }
      targetSlot = 'slot-1';
    }
    const targetLabel = SLOT_DEFS.find((s) => s.key === targetSlot)?.label ?? targetSlot;
    const res = importSaveJson(txt, targetSlot);
    if (res.error) {
      setFeedback(res.error);
    } else if (res.state) {
      setFeedback(`Arquivo de carreira importado para ${targetLabel}.`);
      await refreshSlots();
    }
    e.target.value = '';
  };

  const isDarkVariant = mode === 'save_or_load';

  return createPortal(
    (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="slots-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur-[3px] sm:p-5 sm:pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
      style={
        visualViewport
          ? {
              top: `${visualViewport.top}px`,
              bottom: 'auto',
              height: `${visualViewport.height}px`,
            }
          : undefined
      }
      onClick={onClose}
    >
      <div
        className={
          isDarkVariant
            ? 'game-scrollbar max-h-[92dvh] w-full max-w-[660px] overflow-y-auto rounded-[2px] border border-white/[0.14] border-t-[3px] border-t-[#2EA043] bg-[#161917] px-5 py-5 text-[#F3F5F4] shadow-2xl sm:px-7 sm:py-6'
            : 'newsprint-frontpage game-scrollbar max-h-[92dvh] w-full max-w-[660px] overflow-y-auto border-2 border-[#1A1A1A] px-5 py-5 text-[#1A1A1A] sm:px-7 sm:py-6'
        }
        style={
          visualViewport
            ? { maxHeight: `${Math.max(0, visualViewport.height - 24)}px` }
            : undefined
        }
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Arquivo de Carreira */}
        <header
          className={
            isDarkVariant
              ? 'mb-5 flex items-start justify-between gap-3 border-b border-white/[0.1] pb-3.5'
              : 'newsprint-double-rule mb-5 flex items-start justify-between gap-3 pb-3'
          }
        >
          <div>
            <p
              className={
                isDarkVariant
                  ? 'text-[10px] font-bold uppercase tracking-[0.16em] text-[#4ADE80]'
                  : 'text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]'
              }
            >
              ARQUIVO DE CARREIRA
            </p>
            <h2
              id="slots-modal-title"
              className={`font-display mt-0.5 text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] sm:text-[28px] ${
                isDarkVariant ? 'text-white' : 'text-[#1A1A1A]'
              }`}
            >
              SALVAR E CARREGAR CARREIRA
            </h2>
          </div>

          <button
            type="button"
            aria-label="Fechar gerenciador de gravações"
            onClick={onClose}
            className={
              isDarkVariant
                ? 'focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-white/20 bg-transparent text-sm font-bold text-[#F3F5F4] transition-colors hover:bg-white/10'
                : 'focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[#1A1A1A] bg-transparent text-sm font-bold text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]'
            }
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>

        {/* Subtítulo + Botão Importar Arquivo */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 text-xs">
          <p className={`max-w-md leading-relaxed ${isDarkVariant ? 'text-[#9EA6A0]' : 'text-[#1A1A1A]/75'}`}>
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
              className={
                isDarkVariant
                  ? 'focus-ring inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] border border-white/20 bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-widest text-[#F3F5F4] transition-colors hover:bg-white/10'
                  : 'focus-ring inline-flex min-h-[36px] items-center gap-1.5 border border-[#1A1A1A] bg-transparent px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-widest text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]'
              }
            >
              <span aria-hidden="true">↑</span>
              <span>IMPORTAR ARQUIVO</span>
            </button>
          </div>
        </div>

        {/* Faixa de Aviso de Estado */}
        {feedback && (
          <div
            role="status"
            className={
              isDarkVariant
                ? 'mb-4 flex items-center gap-2 rounded-[2px] border border-white/[0.1] border-l-[3px] border-l-[#2EA043] bg-[#2EA043]/15 px-3.5 py-2.5 text-xs font-medium text-[#D1FAE5]'
                : 'mb-4 flex items-center gap-2 border border-[#1A1A1A] bg-[#E0D5C1] px-3.5 py-2.5 text-xs font-medium text-[#1A1A1A]'
            }
          >
            <CheckCircleIcon
              className={`h-4 w-4 shrink-0 ${isDarkVariant ? 'text-[#4ADE80]' : 'text-[#1A1A1A]'}`}
              aria-hidden="true"
            />
            <span>{feedback}</span>
          </div>
        )}

        {/* Lista de 5 Slots separados por filetes finos 1px */}
        <div
          className={
            isDarkVariant
              ? 'divide-y divide-white/[0.08] border-t border-b border-white/[0.1]'
              : 'divide-y divide-[#1A1A1A]/20 border-t border-b border-[#1A1A1A]/25'
          }
        >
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
                  isDarkVariant
                    ? hasAlert
                      ? 'border-l-[#F59E0B] bg-white/[0.05]'
                      : st
                        ? 'border-l-transparent hover:border-l-[#2EA043] hover:bg-white/[0.035]'
                        : 'border-l-transparent hover:border-l-white/30 hover:bg-white/[0.025]'
                    : hasAlert
                      ? 'border-l-[#C0392B] bg-[#DFD3C0]/80'
                      : st
                        ? 'border-l-transparent hover:border-l-[#C0392B] hover:bg-[#DFD3C0]/55'
                        : 'border-l-transparent hover:border-l-[#1A1A1A] hover:bg-[#1A1A1A]/[0.03]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-display text-sm font-extrabold uppercase tracking-[0.02em] ${
                          isDarkVariant ? 'text-white' : 'text-[#1A1A1A]'
                        }`}
                      >
                        {slot.label}
                      </span>
                      <span
                        className="border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest tabular-nums"
                        style={
                          isDarkVariant
                            ? st
                              ? {
                                  borderColor: 'rgba(46, 160, 67, 0.45)',
                                  backgroundColor: 'rgba(46, 160, 67, 0.14)',
                                  color: '#4ADE80',
                                }
                              : {
                                  borderColor: 'rgba(255, 255, 255, 0.14)',
                                  color: 'rgba(243, 245, 244, 0.55)',
                                }
                            : st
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
                      <div
                        className={`mt-1 text-[12px] tabular-nums ${
                          isDarkVariant ? 'text-[#B6BEB8]' : 'text-[#1A1A1A]/75'
                        }`}
                      >
                        <strong className={isDarkVariant ? 'font-bold text-white' : 'font-bold text-[#1A1A1A]'}>
                          {club?.name ?? 'Clube'}
                        </strong>{' '}
                        · Téc. {st.coach.name} · v{st.version ?? '1.4'}
                      </div>
                    ) : (
                      <div className={`mt-1 text-[12px] ${isDarkVariant ? 'text-[#8B948E]' : 'text-[#1A1A1A]/70'}`}>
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
                        className={
                          isDarkVariant
                            ? 'focus-ring inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-[#2EA043]/50 bg-[#2EA043]/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#4ADE80] transition-colors hover:bg-[#2EA043] hover:text-white'
                            : 'focus-ring inline-flex min-h-[34px] items-center gap-1.5 border border-[#1A1A1A] bg-transparent px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]'
                        }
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
                          className={
                            isDarkVariant
                              ? 'focus-ring inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-white/15 bg-white/[0.08] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/15'
                              : 'focus-ring inline-flex min-h-[34px] items-center gap-1.5 bg-[#1A1A1A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E8DFCE] transition-colors hover:bg-[#C0392B]'
                          }
                        >
                          <FolderOpenIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Carregar</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Exportar ${slot.label}`}
                          title={`Exportar ${slot.label}`}
                          onClick={() => handleExport(st)}
                          className={
                            isDarkVariant
                              ? 'focus-ring inline-flex h-[34px] w-[34px] items-center justify-center rounded-[2px] border border-white/15 text-[#B6BEB8] transition-colors hover:border-white/35 hover:text-white'
                              : 'focus-ring inline-flex h-[34px] w-[34px] items-center justify-center border border-[#1A1A1A]/35 text-[#1A1A1A] transition-colors hover:border-[#1A1A1A] hover:bg-[#1A1A1A]/10'
                          }
                        >
                          <ExportFileIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Limpar ${slot.label}`}
                          title={`Remover ${slot.label}`}
                          onClick={() => setConfirmDelete(slot.key)}
                          className={
                            isDarkVariant
                              ? 'focus-ring inline-flex h-[34px] w-[34px] items-center justify-center rounded-[2px] border border-[#EF4444]/40 text-[#FCA5A5] transition-colors hover:bg-[#EF4444] hover:text-white'
                              : 'focus-ring inline-flex h-[34px] w-[34px] items-center justify-center border border-[#C0392B]/45 text-[#C0392B] transition-colors hover:bg-[#C0392B] hover:text-[#E8DFCE]'
                          }
                        >
                          <TrashBinIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isOverwriting && (
                  <div
                    className={
                      isDarkVariant
                        ? 'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-2.5'
                        : 'mt-3 flex flex-wrap items-center justify-between gap-2 border border-[#1A1A1A] bg-[#E0D5C1] p-2.5'
                    }
                  >
                    <span className={`font-semibold ${isDarkVariant ? 'text-[#FDE68A]' : 'text-[#1A1A1A]'}`}>
                      Sobrescrever {slot.label}? Os dados salvos anteriormente serão substituídos.
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveInto(slot.key)}
                        className={
                          isDarkVariant
                            ? 'focus-ring rounded-[2px] bg-[#2EA043] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white hover:bg-[#248636]'
                            : 'focus-ring bg-[#1A1A1A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E8DFCE] hover:bg-[#C0392B]'
                        }
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmOverwrite(null)}
                        className={
                          isDarkVariant
                            ? 'focus-ring rounded-[2px] border border-white/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F3F5F4] hover:bg-white/10'
                            : 'focus-ring border border-[#1A1A1A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A] hover:bg-[#1A1A1A]/10'
                        }
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                {isDeleting && (
                  <div
                    className={
                      isDarkVariant
                        ? 'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-[#EF4444]/45 bg-[#EF4444]/12 p-2.5'
                        : 'mt-3 flex flex-wrap items-center justify-between gap-2 border border-[#C0392B] bg-[#C0392B]/10 p-2.5'
                    }
                  >
                    <span className={`font-semibold ${isDarkVariant ? 'text-[#FCA5A5]' : 'text-[#1A1A1A]'}`}>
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
                        className={
                          isDarkVariant
                            ? 'focus-ring rounded-[2px] bg-[#EF4444] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white hover:bg-[#DC2626]'
                            : 'focus-ring bg-[#C0392B] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E8DFCE] hover:bg-[#1A1A1A]'
                        }
                      >
                        Apagar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(null)}
                        className={
                          isDarkVariant
                            ? 'focus-ring rounded-[2px] border border-white/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F3F5F4] hover:bg-white/10'
                            : 'focus-ring border border-[#1A1A1A] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A] hover:bg-[#1A1A1A]/10'
                        }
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
    ),
    document.body,
  );
}
