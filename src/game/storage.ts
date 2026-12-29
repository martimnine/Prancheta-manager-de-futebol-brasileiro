import {
  CURRENT_SAVE_VERSION,
  LEGACY_SAVE_STORAGE_KEYS,
  LEGACY_SETTINGS_STORAGE_KEYS,
  SAVE_INDEX_STORAGE_KEY,
  SAVE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
} from './constants';
import {
  ALL_SLOT_KEYS,
  deleteIndexedDbSlot,
  isIndexedDbSupported,
  readIndexedDbSlots,
  loadSettingsFromIndexedDb,
  saveSettingsToIndexedDb,
  saveSlotToIndexedDb,
} from './indexedDbStorage';
import { migrateGameState, repairUnavailableUserStarters, userStartingIdsDiffer } from './migration';
import { rewriteStockCareerNews } from './careerNews';
import { assertStoredSave, checkImportedSave, checkStoredSave } from './saveValidation';
import type { GameSettings, GameState, SaveSlotSummary, SlotKey } from './types';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  matchSpeed: '4x',
  theme: 'stadium',
  textSize: 'normal',
  layoutMode: 'auto',
  reduceMotion: false,
  oneHandMode: false,
  aiDifficulty: 'equilibrada',
  sfxVolume: 80,
  crowdVolume: 70,
};

export type SlotMap = Record<SlotKey, GameState | null>;

export interface SaveWriteResult {
  ok: boolean;
  /** Onde o save ficou gravado de fato. */
  backend?: 'indexeddb' | 'local';
  error?: string;
}

export interface UnreadableSlot {
  slotKey: SlotKey;
  reason: string;
}

export interface StorageHealth {
  readError: string | null;
  writeError: string | null;
  unreadable: UnreadableSlot[];
}

export const MANUAL_SLOT_KEYS: SlotKey[] = ['slot-1', 'slot-2', 'slot-3', 'slot-4'];

const READ_ERROR_MESSAGE =
  'Não foi possível ler os saves do aparelho. Para não sobrescrevê-los, a gravação está suspensa.';
const WRITE_ERROR_MESSAGE =
  'Não foi possível salvar. O armazenamento pode estar cheio ou bloqueado. Exporte a carreira em JSON.';
const PROTECTED_SLOT_MESSAGE =
  'Este slot guarda um save ilegível e está protegido. Exporte ou apague esse save para liberar o slot.';

const saveQueues = new Map<SlotKey, Promise<void>>();
const memorySlots = new Map<SlotKey, GameState>();
const lastResults = new Map<SlotKey, SaveWriteResult>();
const unreadableSlots = new Map<SlotKey, { reason: string; raw: unknown; source: 'indexeddb' | 'local' }>();
/** Conteúdo local que nem chega a ser uma lista de saves. */
let unreadableLocalBlob: string | null = null;
const heldWrites = new Map<SlotKey, GameState>();
let autoConflict = false;
const CONFLICT_MESSAGE =
  'O autosave do aparelho guarda outra carreira. Exporte a carreira atual ou carregue um save.';
let readError: string | null = null;
let writeError: string | null = null;
let healthSnapshot: StorageHealth = { readError: null, writeError: null, unreadable: [] };
const healthListeners = new Set<() => void>();

function publishHealth(): void {
  const next: StorageHealth = {
    readError,
    writeError,
    unreadable: ALL_SLOT_KEYS.flatMap((slotKey) => {
      const entry = unreadableSlots.get(slotKey);
      return entry ? [{ slotKey, reason: entry.reason }] : [];
    }),
  };
  if (JSON.stringify(next) === JSON.stringify(healthSnapshot)) return;
  healthSnapshot = next;
  for (const listener of healthListeners) listener();
}

export function getStorageHealth(): StorageHealth {
  return healthSnapshot;
}

export function subscribeStorageHealth(listener: () => void): () => void {
  healthListeners.add(listener);
  return () => {
    healthListeners.delete(listener);
  };
}

const changeListeners = new Set<() => void>();

/** Avisa quando slots mudam fora do autosave (salvar, importar, apagar). */
export function subscribeSlotChanges(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

function notifySlotChanges(): void {
  for (const listener of changeListeners) listener();
}

export function isSlotProtected(slotKey: SlotKey): boolean {
  return unreadableSlots.has(slotKey);
}

export function exportUnreadableSlot(slotKey: SlotKey): string | null {
  const entry = unreadableSlots.get(slotKey);
  if (!entry) return null;
  return typeof entry.raw === 'string' ? entry.raw : JSON.stringify(entry.raw, null, 2);
}

function emptySlotMap(): SlotMap {
  return { auto: null, 'slot-1': null, 'slot-2': null, 'slot-3': null, 'slot-4': null };
}

function slotOf(save: { slotKey?: unknown } | null | undefined): SlotKey {
  const key = save?.slotKey as SlotKey | undefined;
  return key && ALL_SLOT_KEYS.includes(key) ? key : 'auto';
}

function getLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function rememberSlot(state: GameState): void {
  const slotKey = slotOf(state);
  const previous = memorySlots.get(slotKey);
  if (!previous || String(state.updatedAt ?? '') >= String(previous.updatedAt ?? '')) {
    memorySlots.set(slotKey, state);
  }
}

function forgetSlot(slotKey: SlotKey): void {
  memorySlots.delete(slotKey);
}

function enqueue(slotKey: SlotKey, task: () => Promise<void>): void {
  const previous = saveQueues.get(slotKey) ?? Promise.resolve();
  saveQueues.set(
    slotKey,
    previous.catch(() => undefined).then(task).catch(() => undefined)
  );
}

function recordResult(slotKey: SlotKey, result: SaveWriteResult): void {
  lastResults.set(slotKey, result);
  const failure = [...lastResults.values()].find((item) => !item.ok);
  writeError = failure?.error ?? null;
  publishHealth();
}

function queueSlotSave(slotKey: SlotKey, state: GameState, savedLocally?: boolean): void {
  enqueue(slotKey, async () => {
    let saved = await saveSlotToIndexedDb(slotKey, state);
    if (!saved && isIndexedDbSupported()) {
      saved = await saveSlotToIndexedDb(slotKey, state);
    }
    if (savedLocally === undefined) return;
    if (saved) recordResult(slotKey, { ok: true, backend: 'indexeddb' });
    else if (savedLocally) recordResult(slotKey, { ok: true, backend: 'local' });
    else recordResult(slotKey, { ok: false, error: WRITE_ERROR_MESSAGE });
  });
}

/** Aguarda a última gravação do slot e informa se ela chegou ao armazenamento. */
export async function confirmSlotSave(slotKey: SlotKey): Promise<SaveWriteResult> {
  await saveQueues.get(slotKey);
  return lastResults.get(slotKey) ?? { ok: false, error: WRITE_ERROR_MESSAGE };
}

function summarizeSave(save: GameState): SaveSlotSummary {
  const club = Array.isArray(save.clubs)
    ? save.clubs.find((c) => c.id === save.userClubId)
    : undefined;
  return {
    saveId: save.saveId,
    slotKey: save.slotKey ?? 'auto',
    dataProfile: save.dataProfile ?? 'fictional',
    clubName: club?.name ?? 'Clube',
    leagueName: save.leagueName ?? 'Série A 2026',
    coachName: save.coach?.name ?? 'Técnico',
    round: typeof save.currentRound === 'number' ? save.currentRound : 1,
    totalRounds: typeof save.totalRounds === 'number' ? save.totalRounds : 38,
    currentDay: typeof save.currentDay === 'number' ? save.currentDay : 1,
    seasonYear: typeof save.seasonYear === 'number' ? save.seasonYear : 2026,
    updatedAt: typeof save.updatedAt === 'string' ? save.updatedAt : new Date().toISOString(),
  };
}

function readStoredSave(raw: unknown): { state: GameState } | { error: string } {
  try {
    assertStoredSave(raw);
    const normalized = normalizeLoadedSave(raw);
    const error = checkStoredSave(normalized);
    return error ? { error } : { state: normalized };
  } catch (err) {
    return { error: checkStoredSave(raw) ?? (err instanceof Error ? err.message : 'Save ilegível.') };
  }
}

function protectSlot(slotKey: SlotKey, reason: string, raw: unknown, source: 'indexeddb' | 'local'): void {
  if (unreadableSlots.get(slotKey)?.source === 'indexeddb' && source === 'local') return;
  unreadableSlots.set(slotKey, { reason, raw, source });
}

function readLocalFullSaves(): GameState[] {
  const storage = getLocalStorage();
  if (!storage) return [];
  const collected: GameState[] = [];
  const seen = new Set<string>();
  const broken: Array<{ slotKey: SlotKey; reason: string; raw: unknown; time: string }> = [];
  for (const key of [SAVE_STORAGE_KEY, ...LEGACY_SAVE_STORAGE_KEYS]) {
    let raw: string | null = null;
    let parsed: unknown;
    try {
      raw = storage.getItem(key);
      if (!raw) continue;
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    if (!Array.isArray(parsed)) {
      if (raw && key === SAVE_STORAGE_KEY) {
        unreadableLocalBlob = raw;
        protectSlot('auto', 'A cópia local dos saves está corrompida.', raw, 'local');
      }
      continue;
    }
    for (const item of parsed) {
      const slotKey = slotOf(item);
      const id = `${slotKey}:${String(item?.saveId)}`;
      if (seen.has(id)) continue;
      const result = readStoredSave(item);
      if ('state' in result) {
        seen.add(id);
        collected.push({ ...result.state, slotKey });
      } else if (key === SAVE_STORAGE_KEY) {
        broken.push({ slotKey, reason: result.error, raw: item, time: String(item?.updatedAt ?? '') });
      }
    }
  }
  for (const entry of broken) {
    // Versões antigas acumulavam várias carreiras no mesmo slot; sobras antigas não bloqueiam.
    const superseded = collected.some(
      (save) => slotOf(save) === entry.slotKey && entry.time !== '' && String(save.updatedAt ?? '') > entry.time
    );
    if (!superseded) protectSlot(entry.slotKey, entry.reason, entry.raw, 'local');
  }
  publishHealth();
  return collected;
}

/** Mantém apenas o save mais recente de cada slot. */
function mergeSaves(groups: GameState[][]): GameState[] {
  const bySlot = new Map<SlotKey, GameState>();
  for (const group of groups) {
    for (const save of group) {
      if (!save || typeof save.saveId !== 'string') continue;
      const slotKey = slotOf(save);
      const existing = bySlot.get(slotKey);
      if (!existing || String(save.updatedAt ?? '') >= String(existing.updatedAt ?? '')) {
        bySlot.set(slotKey, save);
      }
    }
  }
  return [...bySlot.values()].sort(
    (a, b) =>
      String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')) ||
      (slotOf(a) === 'auto' ? -1 : slotOf(b) === 'auto' ? 1 : 0)
  );
}

function persistSaveIndex(saves: GameState[]): void {
  const storage = getLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(SAVE_INDEX_STORAGE_KEY, JSON.stringify(saves.map(summarizeSave)));
  } catch {
    // Index is best-effort; IndexedDB remains the durable store.
  }
}

/** Devolve os slots que couberam na cópia local. Entradas ilegíveis são preservadas. */
function persistFullSavesBestEffort(saves: GameState[]): Set<SlotKey> {
  const storage = getLocalStorage();
  const none = new Set<SlotKey>();
  if (!storage || unreadableLocalBlob !== null) return none;
  persistSaveIndex(saves);
  const preserved = [...unreadableSlots.values()]
    .filter((entry) => entry.source === 'local')
    .map((entry) => entry.raw);
  const attempt = (subset: GameState[]): boolean => {
    try {
      storage.setItem(SAVE_STORAGE_KEY, JSON.stringify([...subset, ...preserved]));
      return true;
    } catch {
      return false;
    }
  };
  if (attempt(saves)) return new Set(saves.map(slotOf));
  const newest = saves[0];
  if (newest && saves.length > 1 && attempt([newest])) return new Set([slotOf(newest)]);
  if (preserved.length > 0) {
    attempt([]);
    return none;
  }
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore
  }
  return none;
}

function nextTimestamp(): string {
  let latest = 0;
  for (const save of memorySlots.values()) {
    const time = Date.parse(String(save.updatedAt ?? ''));
    if (Number.isFinite(time) && time > latest) latest = time;
  }
  return new Date(Math.max(Date.now(), latest + 1)).toISOString();
}

function stampCareerState(state: GameState, slotKey: SlotKey): GameState {
  return {
    ...state,
    version: CURRENT_SAVE_VERSION,
    slotKey,
    updatedAt: nextTimestamp(),
  };
}

export function loadSettings(): GameSettings {
  try {
    const storage = getLocalStorage();
    if (!storage) return DEFAULT_SETTINGS;
    let raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      for (const legacyKey of LEGACY_SETTINGS_STORAGE_KEYS) {
        const found = storage.getItem(legacyKey);
        if (found) {
          raw = found;
          break;
        }
      }
    }
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    const storage = getLocalStorage();
    storage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    void saveSettingsToIndexedDb(settings);
  } catch {
    // Ignore storage errors
  }
}

export async function hydrateSettingsFromIndexedDb(): Promise<GameSettings | null> {
  const fromIdb = await loadSettingsFromIndexedDb();
  if (!fromIdb) return null;
  const merged = { ...DEFAULT_SETTINGS, ...fromIdb };
  try {
    getLocalStorage()?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore
  }
  return merged;
}

export function normalizeLoadedSave(rawSave: GameState): GameState {
  return rewriteStockCareerNews(migrateGameState(rawSave));
}

export function loadAllSaves(): GameState[] {
  try {
    const localSaves = readLocalFullSaves();
    const merged = mergeSaves([localSaves, [...memorySlots.values()]]);
    for (const save of merged) {
      rememberSlot(save);
    }
    return merged;
  } catch {
    return mergeSaves([[...memorySlots.values()]]);
  }
}

function writeSlot(slotKey: SlotKey, state: GameState): GameState {
  const existing = loadAllSaves();
  const updated = stampCareerState(repairUnavailableUserStarters(state), slotKey);
  if (unreadableSlots.has(slotKey)) {
    recordResult(slotKey, { ok: false, error: PROTECTED_SLOT_MESSAGE });
    return updated;
  }
  if (readError) {
    heldWrites.set(slotKey, updated);
    recordResult(slotKey, { ok: false, error: READ_ERROR_MESSAGE });
    return updated;
  }
  if (slotKey === 'auto' && autoConflict) {
    recordResult(slotKey, { ok: false, error: CONFLICT_MESSAGE });
    return updated;
  }
  memorySlots.set(slotKey, updated);
  const saves = [updated, ...existing.filter((save) => slotOf(save) !== slotKey)];
  const local = persistFullSavesBestEffort(saves);
  queueSlotSave(slotKey, updated, local.has(slotKey));
  return updated;
}

/** Estado da sessão: sempre ligado ao autosave, para não alterar o slot manual de origem. */
export function toLiveCareer(state: GameState): GameState {
  return state.slotKey === 'auto' ? state : { ...state, slotKey: 'auto' };
}

/** Autosave. Grava somente em `auto`; slots manuais mudam apenas por `saveGameToSlot`. */
export function saveGameState(state: GameState): void {
  writeSlot('auto', state);
}

/** Abre uma carreira escolhida pelo jogador e a torna o autosave. */
export function activateCareer(state: GameState): GameState {
  autoConflict = false;
  heldWrites.delete('auto');
  const live = toLiveCareer(state);
  writeSlot('auto', live);
  return live;
}

export function saveGameToSlot(slotKey: SlotKey, state: GameState): GameState {
  return writeSlot(slotKey, state);
}

export async function saveGameToSlotConfirmed(
  slotKey: SlotKey,
  state: GameState
): Promise<SaveWriteResult & { state?: GameState }> {
  const previous = memorySlots.get(slotKey);
  const saved = writeSlot(slotKey, state);
  const result = await confirmSlotSave(slotKey);
  if (result.ok) {
    notifySlotChanges();
    return { ...result, state: saved };
  }
  heldWrites.delete(slotKey);
  if (memorySlots.get(slotKey) === saved) {
    if (previous) memorySlots.set(slotKey, previous);
    else forgetSlot(slotKey);
    persistSaveIndex(loadAllSaves());
  }
  lastResults.delete(slotKey);
  writeError = [...lastResults.values()].find((item) => !item.ok)?.error ?? null;
  publishHealth();
  return result;
}

export async function flushPendingCareerSaves(): Promise<void> {
  const pending = [...saveQueues.values()];
  await Promise.all(pending.map((item) => item.catch(() => undefined)));
}

export async function syncIndexedDbSlotsToLocal(): Promise<SlotMap> {
  await flushPendingCareerSaves();
  const read = await readIndexedDbSlots();
  const localSaves = loadAllSaves();
  const result = emptySlotMap();
  readError = read.status === 'error' ? READ_ERROR_MESSAGE : null;

  for (const key of ALL_SLOT_KEYS) {
    const rawIdb = read.slots[key] ?? null;
    let idbMatch: GameState | null = null;
    if (rawIdb) {
      const parsed = readStoredSave(rawIdb);
      if ('state' in parsed) {
        idbMatch = { ...parsed.state, slotKey: key };
        if (unreadableSlots.get(key)?.source === 'indexeddb') unreadableSlots.delete(key);
      } else {
        protectSlot(key, parsed.error, rawIdb, 'indexeddb');
      }
    }
    const localMatch = localSaves.find((s) => slotOf(s) === key) ?? null;
    const winner = mergeSaves([[localMatch, idbMatch].filter((s): s is GameState => Boolean(s))])[0] ?? null;
    result[key] = winner;
    if (winner) {
      memorySlots.set(key, winner);
      const repairedLineup = Boolean(rawIdb && idbMatch && userStartingIdsDiffer(rawIdb, idbMatch));
      if (
        read.status === 'ok' &&
        !unreadableSlots.has(key) &&
        (repairedLineup || !idbMatch || String(winner.updatedAt ?? '') > String(idbMatch.updatedAt ?? ''))
      ) {
        queueSlotSave(key, winner);
      }
    }
  }

  if (!readError) {
    for (const [key, held] of [...heldWrites]) {
      heldWrites.delete(key);
      const stored = result[key];
      if (!stored || stored.saveId === held.saveId) {
        result[key] = writeSlot(key, held);
      } else {
        if (key === 'auto') autoConflict = true;
        recordResult(key, { ok: false, error: CONFLICT_MESSAGE });
      }
    }
    if (unreadableLocalBlob === null) persistFullSavesBestEffort(loadAllSaves());
  }
  publishHealth();
  if (!result.auto && !unreadableSlots.has('auto')) {
    result.auto = loadAllSaves()[0] ?? null;
  }
  return result;
}

export function getSlotMapSync(): SlotMap {
  const localSaves = loadAllSaves();
  const result = emptySlotMap();
  for (const save of localSaves) {
    const k = slotOf(save);
    if (!result[k]) {
      result[k] = save;
    }
  }
  if (!result.auto && localSaves[0] && !unreadableSlots.has('auto')) {
    result.auto = localSaves[0];
  }
  return result;
}

function removeFromLegacyKeys(slotKey: SlotKey): void {
  const storage = getLocalStorage();
  if (!storage) return;
  for (const key of LEGACY_SAVE_STORAGE_KEYS) {
    try {
      const raw = storage.getItem(key);
      if (!raw) continue;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) continue;
      const kept = parsed.filter((item) => slotOf(item) !== slotKey);
      if (kept.length === parsed.length) continue;
      if (kept.length === 0) storage.removeItem(key);
      else storage.setItem(key, JSON.stringify(kept));
    } catch {
      // Chave legada ilegível não volta a ser carregada.
    }
  }
}

export function deleteSaveBySlotKey(slotKey: SlotKey): void {
  const saves = loadAllSaves().filter((s) => slotOf(s) !== slotKey);
  forgetSlot(slotKey);
  heldWrites.delete(slotKey);
  lastResults.delete(slotKey);
  if (slotKey === 'auto') autoConflict = false;
  const entry = unreadableSlots.get(slotKey);
  unreadableSlots.delete(slotKey);
  if (entry && entry.raw === unreadableLocalBlob) unreadableLocalBlob = null;
  removeFromLegacyKeys(slotKey);
  persistFullSavesBestEffort(saves);
  writeError = [...lastResults.values()].find((item) => !item.ok)?.error ?? null;
  publishHealth();
  enqueue(slotKey, async () => {
    const deleted = await deleteIndexedDbSlot(slotKey);
    if (!deleted && isIndexedDbSupported()) {
      recordResult(slotKey, { ok: false, error: 'Não foi possível apagar o save do aparelho.' });
    } else {
      lastResults.set(slotKey, { ok: true });
    }
  });
}

export async function deleteSaveBySlotKeyConfirmed(slotKey: SlotKey): Promise<SaveWriteResult> {
  deleteSaveBySlotKey(slotKey);
  const result = await confirmSlotSave(slotKey);
  notifySlotChanges();
  return result;
}

export function deleteSaveSlot(saveId: string): void {
  try {
    const all = loadAllSaves();
    const target = all.find((s) => s.saveId === saveId);
    const saves = all.filter((s) => s.saveId !== saveId);
    persistFullSavesBestEffort(saves);
    const storage = getLocalStorage();
    if (storage) {
      for (const legacyKey of LEGACY_SAVE_STORAGE_KEYS) {
        storage.removeItem(legacyKey);
      }
    }
    if (target?.slotKey) {
      forgetSlot(target.slotKey);
      void deleteIndexedDbSlot(target.slotKey);
    }
  } catch {
    // Ignore storage errors
  }
}

export function duplicateSaveSlot(saveId: string): GameState | null {
  const saves = loadAllSaves();
  const target = saves.find((s) => s.saveId === saveId);
  if (!target) return null;
  const usedSlots = new Set(saves.map((s) => s.slotKey));
  const freeSlot =
    (['slot-1', 'slot-2', 'slot-3', 'slot-4'] as SlotKey[]).find((k) => !usedSlots.has(k)) ??
    'slot-4';
  const copy: GameState = {
    ...target,
    slotKey: freeSlot,
    saveId: `save-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    updatedAt: new Date().toISOString(),
  };
  writeSlot(freeSlot, copy);
  return copy;
}

export function exportSaveJson(state: GameState): string {
  return JSON.stringify(migrateGameState(state), null, 2);
}

export function buildSaveFileName(state: GameState): string {
  return `prancheta-${state.userClubId}-r${state.currentRound}.json`;
}

/** Valida e migra um arquivo sem gravar nada. */
export function parseSaveJson(rawText: string): { state?: GameState; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { error: 'JSON inválido. Verifique o arquivo selecionado.' };
  }
  const error = checkImportedSave(parsed);
  if (error) return { error };
  const result = readStoredSave(parsed);
  if ('error' in result) return { error: `Não foi possível abrir este save: ${result.error}` };
  return { state: result.state };
}

/** Primeiro slot manual livre, ou null se todos estiverem ocupados. */
export function findFreeManualSlot(slots: SlotMap = getSlotMapSync()): SlotKey | null {
  return MANUAL_SLOT_KEYS.find((key) => !slots[key] && !unreadableSlots.has(key)) ?? null;
}

function checkImportTarget(targetSlotKey: SlotKey, overwrite: boolean): string | null {
  if (!ALL_SLOT_KEYS.includes(targetSlotKey)) return 'Slot de destino inválido.';
  if (readError) return READ_ERROR_MESSAGE;
  const occupied = loadAllSaves().some((save) => slotOf(save) === targetSlotKey);
  if (unreadableSlots.has(targetSlotKey)) return PROTECTED_SLOT_MESSAGE;
  if (occupied && !overwrite) return 'Este slot já está ocupado. Confirme a substituição.';
  return null;
}

/** Grava o save importado apenas no slot escolhido. */
export function importSaveJson(
  rawText: string,
  targetSlotKey?: SlotKey,
  options: { overwrite?: boolean } = {}
): { state?: GameState; error?: string } {
  const parsed = parseSaveJson(rawText);
  if (!parsed.state) return parsed;
  const target = targetSlotKey ?? findFreeManualSlot();
  if (!target) return { error: 'Todos os slots manuais estão ocupados. Escolha qual substituir.' };
  const error = checkImportTarget(target, Boolean(options.overwrite));
  if (error) return { error };
  return { state: writeSlot(target, parsed.state) };
}

export async function importParsedSave(
  state: GameState,
  targetSlotKey: SlotKey,
  options: { overwrite?: boolean } = {}
): Promise<SaveWriteResult & { state?: GameState }> {
  const error = checkImportTarget(targetSlotKey, Boolean(options.overwrite));
  if (error) return { ok: false, error };
  return saveGameToSlotConfirmed(targetSlotKey, state);
}

export function listSaveSummaries(): SaveSlotSummary[] {
  const saves = loadAllSaves();
  if (saves.length > 0) {
    return saves.map(summarizeSave);
  }
  try {
    const raw = getLocalStorage()?.getItem(SAVE_INDEX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SaveSlotSummary[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && !unreadableSlots.has(slotOf(item)));
  } catch {
    return [];
  }
}

export function getLatestSave(): GameState | null {
  const saves = loadAllSaves();
  return saves.length > 0 ? saves[0] : null;
}

export function resetCareerSaveCacheForTests(): void {
  memorySlots.clear();
  saveQueues.clear();
  lastResults.clear();
  unreadableSlots.clear();
  heldWrites.clear();
  autoConflict = false;
  unreadableLocalBlob = null;
  readError = null;
  writeError = null;
  publishHealth();
}
