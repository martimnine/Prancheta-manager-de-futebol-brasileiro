/**
 * Registro por minuto dos lances da partida ao vivo, usado só pela apresentação.
 * Copia fatos e coordenadas que o motor já calculou; nada aqui volta para a simulação.
 */

export type TipoLanceDoCampo = 'pass' | 'shot' | 'goal' | 'corner' | 'save' | 'foul';
import type { MatchEvent } from '../types';
import { filterMatchEventsByPresentation } from '../deepSystems';
import { resolveMatchVisualCue, type MatchVisualCue } from './visualEventResolver';

/** Coordenada abstrata do motor, de 0 a 100, com o mandante atacando para a direita. */
export interface PontoDoLance {
  x: number;
  y: number;
}

export interface LanceDoCampo {
  minute: number;
  tipo: TipoLanceDoCampo;
  /** Clube que ataca. */
  clubId: string;
  origem: PontoDoLance;
  destino: PontoDoLance;
  finalizadorId?: string;
  assistenteId?: string;
  goleiroId?: string;
  xg?: number;
  penalti?: boolean;
  contraAtaque?: boolean;
  perdaDeBola?: boolean;
  faltaClubId?: string;
}

/** Lance pronto para exibir. Sem origem explícita do motor, nenhuma linha é desenhada. */
export type LanceExibido = Omit<LanceDoCampo, 'origem'> & { origem?: PontoDoLance };

export interface DesfechoDoMinuto {
  attackingSide: 'home' | 'away';
  isCounterAttack: boolean;
  isTurnover: boolean;
  hasShot: boolean;
  xG: number;
  isPenalty: boolean;
  foulSide: 'home' | 'away' | null;
  shooter: { id: string } | null;
  assister: { id: string } | null;
  goalkeeper: { id: string } | null;
}

export interface FonteDeLances {
  fixture: { id: string };
  seed: number;
  currentMinute?: number;
  homeClub: { id: string };
  awayClub: { id: string };
  lancesDoCampo?: LanceDoCampo[];
  ballX?: number;
  ballY?: number;
  ballOriginX?: number;
  ballOriginY?: number;
  lastPlayType?: TipoLanceDoCampo;
  ballOwnerClubId?: string;
}

export function registrarLanceDoCampo(
  minute: number,
  desfecho: DesfechoDoMinuto,
  bola: { tipo: TipoLanceDoCampo; origemX: number; origemY: number; destinoX: number; destinoY: number },
  homeClubId: string,
  awayClubId: string
): LanceDoCampo {
  const lance: LanceDoCampo = {
    minute,
    tipo: bola.tipo,
    clubId: desfecho.attackingSide === 'home' ? homeClubId : awayClubId,
    origem: { x: bola.origemX, y: bola.origemY },
    destino: { x: bola.destinoX, y: bola.destinoY },
  };
  if (desfecho.hasShot && desfecho.shooter) {
    lance.finalizadorId = desfecho.shooter.id;
    if (desfecho.assister) lance.assistenteId = desfecho.assister.id;
    if (desfecho.goalkeeper) lance.goleiroId = desfecho.goalkeeper.id;
    lance.xg = desfecho.xG;
  }
  if (desfecho.isPenalty) lance.penalti = true;
  if (desfecho.isCounterAttack) lance.contraAtaque = true;
  if (desfecho.isTurnover) lance.perdaDeBola = true;
  if (desfecho.foulSide) lance.faltaClubId = desfecho.foulSide === 'home' ? homeClubId : awayClubId;
  return lance;
}

const PRIORIDADE: Record<TipoLanceDoCampo, number> = {
  goal: 6,
  save: 5,
  shot: 4,
  corner: 3,
  foul: 2,
  pass: 1,
};

export function ehFinalizacao(tipo: TipoLanceDoCampo): boolean {
  return tipo === 'goal' || tipo === 'save' || tipo === 'shot';
}

function pontoValido(x: unknown, y: unknown): PontoDoLance | undefined {
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y)
    ? { x, y }
    : undefined;
}

function normalizar(lance: LanceDoCampo): LanceExibido | null {
  const destino = pontoValido(lance.destino?.x, lance.destino?.y);
  if (!destino) return null;
  const origem = pontoValido(lance.origem?.x, lance.origem?.y);
  return { ...lance, destino, origem };
}

/** Monta um lance a partir dos campos antigos do snapshot. */
export function lanceDoSnapshot(fonte: FonteDeLances, minute: number): LanceExibido | null {
  const destino = pontoValido(fonte.ballX, fonte.ballY);
  if (!destino || !fonte.lastPlayType || minute <= 0) return null;
  return {
    minute,
    tipo: fonte.lastPlayType,
    clubId: fonte.ballOwnerClubId ?? fonte.awayClub.id,
    origem: pontoValido(fonte.ballOriginX, fonte.ballOriginY),
    destino,
  };
}

/**
 * Escolhe um único lance entre os minutos (minutoAnterior, minutoAtual].
 * Ordem: gol, defesa, chute, escanteio, falta, passe. No empate vence o mais recente.
 */
export function escolherLanceDoPasso(
  fonte: FonteDeLances,
  minutoAnterior: number,
  minutoAtual: number
): LanceExibido | null {
  const registro = fonte.lancesDoCampo;
  if (!registro || (registro.length === 0 && minutoAtual > 0)) {
    return lanceDoSnapshot(fonte, minutoAtual);
  }
  let escolhido: LanceExibido | null = null;
  for (const bruto of registro) {
    if (bruto.minute <= minutoAnterior || bruto.minute > minutoAtual) continue;
    const lance = normalizar(bruto);
    if (!lance) continue;
    if (
      !escolhido ||
      PRIORIDADE[lance.tipo] > PRIORIDADE[escolhido.tipo] ||
      (PRIORIDADE[lance.tipo] === PRIORIDADE[escolhido.tipo] && lance.minute >= escolhido.minute)
    ) {
      escolhido = lance;
    }
  }
  return escolhido;
}

export function identificarPartida(fonte: Pick<FonteDeLances, 'fixture' | 'seed'>): string {
  return `${fonte.fixture.id}|${fonte.seed}`;
}

/** Identidade do passo exibido: mudanças no mesmo minuto não repetem o lance. */
export function identificarPasso(fonte: Pick<FonteDeLances, 'fixture' | 'seed'>, minute: number): string {
  return `${identificarPartida(fonte)}|${minute}`;
}

/** Passo do relógio em exibição. Fica estável enquanto partida e minuto não mudam. */
export interface PassoDoCampo {
  chave: string;
  partida: string;
  minutoAnterior: number;
  minuto: number;
  lance: LanceExibido | null;
  /** Quantidade de eventos quando o passo chegou; eventos posteriores são ações do usuário. */
  eventosNoPasso: number;
  /** Falso no primeiro quadro de uma partida recém-montada. */
  avancou: boolean;
}

export function atualizarPassoDoCampo(
  anterior: PassoDoCampo | null,
  fonte: FonteDeLances & { events: readonly unknown[] },
  minuto: number
): PassoDoCampo {
  const chave = identificarPasso(fonte, minuto);
  if (anterior && anterior.chave === chave) return anterior;
  const partida = identificarPartida(fonte);
  const avancou = !!anterior && anterior.partida === partida && minuto > anterior.minuto;
  const minutoAnterior = avancou && anterior ? anterior.minuto : minuto - 1;
  return {
    chave,
    partida,
    minutoAnterior,
    minuto,
    lance: escolherLanceDoPasso(fonte, minutoAnterior, minuto),
    eventosNoPasso: fonte.events.length,
    avancou,
  };
}

function ehEventoDeGol(evento: MatchEvent): boolean {
  return evento.type === 'goal' || evento.type === 'penalty';
}

/**
 * Evento do motor que corresponde ao lance escolhido, mesmo quando ele caiu
 * antes do último minuto do passo. Respeita o filtro de melhores momentos.
 */
export function alinharEventoAoLance(
  passo: PassoDoCampo,
  eventos: readonly MatchEvent[],
  ultimoEvento: MatchEvent | null,
  somenteDestaques = false
): MatchEvent | null {
  const lance = passo.lance;
  if (!lance || !ultimoEvento) return ultimoEvento;
  const doPasso = filterMatchEventsByPresentation(
    eventos.slice(0, passo.eventosNoPasso),
    passo.minuto,
    somenteDestaques
  );
  const ultimoDoPasso = doPasso[doPasso.length - 1];
  // Uma ação do usuário depois do passo volta a ter prioridade.
  if (
    !ultimoDoPasso ||
    ultimoDoPasso.minute !== ultimoEvento.minute ||
    ultimoDoPasso.text !== ultimoEvento.text
  ) {
    return ultimoEvento;
  }
  const mesmoMinuto = doPasso.filter((e) => e.minute === lance.minute);
  if (lance.tipo === 'goal') {
    return mesmoMinuto.find((e) => ehEventoDeGol(e) && e.clubId === lance.clubId) ?? ultimoEvento;
  }
  if (ehFinalizacao(lance.tipo)) {
    const chance = mesmoMinuto.find(
      (e) => e.type === 'chance' && e.clubId === lance.clubId && resolveMatchVisualCue(e, e.minute)?.kind === 'chance'
    );
    if (chance) return chance;
  }
  if (ultimoEvento.minute === passo.minuto) return ultimoEvento;
  return mesmoMinuto[mesmoMinuto.length - 1] ?? ultimoEvento;
}

/** Rótulo do evento alinhado, válido durante todo o passo. */
export function resolverAvisoDoPasso(evento: MatchEvent | null, passo: PassoDoCampo): MatchVisualCue | null {
  if (!evento) return null;
  const doLance = passo.lance !== null && evento.minute === passo.lance.minute;
  return resolveMatchVisualCue(evento, doLance ? evento.minute : passo.minuto);
}
