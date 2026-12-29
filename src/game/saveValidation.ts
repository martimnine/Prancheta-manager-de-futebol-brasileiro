import { CURRENT_SAVE_VERSION } from './constants';
import type { GameState } from './types';

type Loose = Record<string, unknown>;

export const INVALID_SAVE_MESSAGE = 'Arquivo JSON não corresponde a um save válido do Prancheta.';

const OPTIONAL_LISTS = [
  'freeAgents',
  'competitions',
  'staffMarket',
  'loans',
  'conversations',
  'trophies',
  'historicalRecords',
  'nationalTeams',
  'internationalFixtures',
  'awardsHistory',
] as const;

function isRecord(value: unknown): value is Loose {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseVersion(value: unknown): [number, number] | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const match = /^v?(\d+)(?:\.(\d+))?(?:\.\d+)?$/.exec(String(value).trim());
  return match ? [Number(match[1]), Number(match[2] ?? 0)] : null;
}

/** Saves sem versão são legados e continuam aceitos. Versões futuras são recusadas. */
export function checkSaveVersion(version: unknown): string | null {
  if (version === undefined || version === null || version === '') return null;
  const parsed = parseVersion(version);
  if (!parsed) return `Versão de save desconhecida (${String(version).slice(0, 20)}).`;
  const current = parseVersion(CURRENT_SAVE_VERSION) ?? [2, 0];
  if (parsed[0] > current[0] || (parsed[0] === current[0] && parsed[1] > current[1])) {
    return `Este save é da versão ${String(version)}, mais nova que a ${CURRENT_SAVE_VERSION}. Atualize o jogo para abri-lo.`;
  }
  return null;
}

/** Mínimo necessário para abrir um save já guardado no aparelho. */
export function checkStoredSave(raw: unknown): string | null {
  if (!isRecord(raw) || !isText(raw.saveId) || !Array.isArray(raw.clubs)) {
    return INVALID_SAVE_MESSAGE;
  }
  const versionError = checkSaveVersion(raw.version);
  if (versionError) return versionError;
  if (!raw.clubs.some((club) => isRecord(club) && isText(club.id))) {
    return 'Save incompleto: nenhum clube encontrado.';
  }
  if (!isRecord(raw.coach) || typeof raw.coach.name !== 'string') {
    return 'Save incompleto: faltam os dados do técnico.';
  }
  for (const key of ['fixtures', 'news', 'objectives', 'finances']) {
    if (!Array.isArray(raw[key])) return `Save incompleto: campo "${key}" ausente ou inválido.`;
  }
  return null;
}

function checkPlayers(players: unknown[], owner: string): string | null {
  for (const player of players) {
    if (!isRecord(player) || !isText(player.id) || !isText(player.position) || !isNumber(player.overall)) {
      return `Save danificado: atleta inválido em ${owner}.`;
    }
  }
  return null;
}

/** Verificação mais rígida para arquivos importados de fora. */
export function checkImportedSave(raw: unknown): string | null {
  if (!isRecord(raw) || !isText(raw.saveId) || !isText(raw.userClubId) || !Array.isArray(raw.clubs) || !Array.isArray(raw.fixtures)) {
    return INVALID_SAVE_MESSAGE;
  }
  const basic = checkStoredSave(raw);
  if (basic) return basic;

  for (const key of ['seasonYear', 'currentDay', 'currentRound', 'totalRounds']) {
    if (!isNumber(raw[key])) return `Save incompleto: campo "${key}" ausente ou inválido.`;
  }
  for (const key of OPTIONAL_LISTS) {
    if (raw[key] !== undefined && raw[key] !== null && !Array.isArray(raw[key])) {
      return `Save danificado: campo "${key}" inválido.`;
    }
  }

  let userClubFound = false;
  for (const club of raw.clubs) {
    if (!isRecord(club) || !isText(club.id) || !isText(club.name) || !isRecord(club.colors) || !Array.isArray(club.players)) {
      return 'Save danificado: há um clube com dados inválidos.';
    }
    const playerError = checkPlayers(club.players, club.name);
    if (playerError) return playerError;
    if (club.id === raw.userClubId) userClubFound = true;
  }
  if (!userClubFound) return 'Save danificado: o clube do técnico não está na lista de clubes.';

  if (Array.isArray(raw.freeAgents)) {
    const freeError = checkPlayers(raw.freeAgents, 'agentes livres');
    if (freeError) return freeError;
  }
  for (const fixture of raw.fixtures) {
    if (!isRecord(fixture) || !isText(fixture.id) || !isText(fixture.homeClubId) || !isText(fixture.awayClubId)) {
      return 'Save danificado: há uma partida com dados inválidos.';
    }
  }
  return null;
}

export function assertStoredSave(raw: unknown): asserts raw is GameState {
  const error = checkStoredSave(raw);
  if (error) throw new Error(error);
}
