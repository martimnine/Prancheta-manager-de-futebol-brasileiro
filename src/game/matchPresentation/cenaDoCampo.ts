/**
 * Cena do campo ao vivo em espaço lógico 760×440: posições, roteiro da animação e clique.
 * Módulo puro de apresentação. Aproximar atletas das pontas do lance é encenação.
 */
import { FORMATION_PITCH_COORDS } from '../../sim/match/ratings';
import type { SimCustomTacticSlot, SimTactics } from '../../sim/types';
import { resolveMatchPlaybackConfig } from '../deepSystems';
import type { LiveHalftimeSnapshot } from '../matchEngine';
import type { GameSettings } from '../types';
import { ehFinalizacao, type LanceExibido, type TipoLanceDoCampo } from './lancesDoCampo';
import type { EffectiveMatchVisualSettings } from './matchVisualSettings';
import { getBallMotionDurationMs, getPlayerMotionDurationMs } from './motionProfiles';

export const CAMPO_LARGURA = 760;
export const CAMPO_ALTURA = 440;
export const DURACAO_GOL_MS = 900;
export const RAIO_MINIMO_CLIQUE_PX = 22;

export interface Ponto {
  x: number;
  y: number;
}

export type PoseJogador = 'parado' | 'corrida1' | 'corrida2' | 'chute';

const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const distancia = (a: Ponto, b: Ponto) => Math.hypot(b.x - a.x, b.y - a.y);

function interpolar(a: Ponto, b: Ponto, t: number): Ponto {
  if (t >= 1) return { x: b.x, y: b.y };
  if (t <= 0) return { x: a.x, y: a.y };
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function projetarNoCampo(p: Ponto): Ponto {
  return { x: 24 + (p.x / 100) * 712, y: 24 + (p.y / 100) * 392 };
}

export interface Enquadramento {
  escala: number;
  deslocX: number;
  deslocY: number;
}

/** Encaixa 760×440 na área disponível, centralizado, como o SVG com preserveAspectRatio. */
export function calcularEnquadramento(largura: number, altura: number): Enquadramento {
  const escala = Math.max(0, Math.min(largura / CAMPO_LARGURA, altura / CAMPO_ALTURA));
  return {
    escala,
    deslocX: (largura - CAMPO_LARGURA * escala) / 2,
    deslocY: (altura - CAMPO_ALTURA * escala) / 2,
  };
}

export function telaParaCampo(p: Ponto, e: Enquadramento): Ponto {
  return { x: (p.x - e.deslocX) / e.escala, y: (p.y - e.deslocY) / e.escala };
}

export function nomeCurtoNoCampo(shortName: string): string {
  const partes = shortName.trim().split(/\s+/).filter(Boolean);
  const ultimo = partes[partes.length - 1] ?? shortName;
  return ultimo.length > 11 ? `${ultimo.slice(0, 10)}.` : ultimo;
}

export function corDoFolego(folego: number): string {
  return folego >= 70 ? '#4ADE80' : folego >= 52 ? '#FFC53D' : '#EF4444';
}

/** Mesma regra de `computeTeamSectorRatings` para escolher posições personalizadas. */
export function resolverPosicoesBase(
  tatica: Partial<SimTactics>,
  clube: { formation: SimTactics['formation']; customSlots?: SimCustomTacticSlot[] | null }
): readonly Ponto[] {
  const formacao = tatica.formation ?? clube.formation;
  const personalizadas =
    tatica.customSlots !== undefined
      ? tatica.customSlots
      : tatica.formation && tatica.formation !== clube.formation
        ? null
        : clube.customSlots;
  if (Array.isArray(personalizadas) && personalizadas.length === 11) return personalizadas;
  return FORMATION_PITCH_COORDS[formacao] ?? FORMATION_PITCH_COORDS['4-3-3'];
}

export interface ContextoDePosicao {
  indice: number;
  mandante: boolean;
  comBola: boolean;
  bola: Ponto;
  minuto: number;
  mentalidade?: string;
  largura?: string;
  linhaDefensiva?: string;
}

export function calcularPosicaoAoVivo(base: Ponto, c: ContextoDePosicao): Ponto {
  const normX = (base.x - 40) / 680;
  const normY = (base.y - 20) / 420;
  const ajusteMentalidade = c.mentalidade === 'ofensiva' ? 0.08 : c.mentalidade === 'defensiva' ? -0.07 : 0;
  const ajustePosse = c.comBola ? 0.1 : -0.08;
  const puxaoX = ((c.mandante ? c.bola.x : 100 - c.bola.x) - 50) / 280;
  const puxaoY = (c.bola.y - 50) / 360;
  const ajusteLinha = c.linhaDefensiva === 'alta' ? 0.035 : c.linhaDefensiva === 'baixa' ? -0.035 : 0;
  const abertura = c.largura === 'aberta' ? 1.08 : c.largura === 'fechada' ? 0.9 : 1;
  const goleiro = c.indice === 0;

  let x = goleiro
    ? limitar(0.05 + (c.comBola ? 0.025 : 0), 0.03, 0.11)
    : limitar(normX * 0.72 + 0.08 + ajusteMentalidade + ajusteLinha + ajustePosse + puxaoX, 0.12, 0.92);
  const y = goleiro
    ? 0.5 + puxaoY * 0.25
    : limitar(0.5 + (normY - 0.5) * abertura + puxaoY * 0.35, 0.08, 0.92);

  x = limitar(x + Math.sin(c.minuto * 0.9 + c.indice * 1.7 + (c.mandante ? 0 : 2.3)) * 0.018, 0.04, 0.95);
  return {
    x: Math.round(c.mandante ? 28 + x * 704 : 732 - x * 704),
    y: Math.round(28 + y * 384),
  };
}

export interface AtletaEmCampo {
  id: string;
  indice: number;
  clubId: string;
  mandante: boolean;
  doUsuario: boolean;
  goleiro: boolean;
  numero: number;
  nome: string;
  folego: number;
  amarelo: boolean;
  posicao: Ponto;
}

export interface CenaDoCampo {
  lance: LanceExibido | null;
  atletas: AtletaEmCampo[];
  bola: Ponto;
  clubComBola: string;
}

/** Monta a cena final. Com um lance escolhido, a bola e o bloco seguem esse lance. */
export function montarCenaDoCampo(
  snapshot: LiveHalftimeSnapshot,
  minuto: number,
  lance: LanceExibido | null
): CenaDoCampo {
  const bolaPct = lance?.destino ?? { x: snapshot.ballX ?? 50, y: snapshot.ballY ?? 50 };
  const clubComBola = lance?.clubId ?? snapshot.ballOwnerClubId ?? snapshot.awayClub.id;
  const atletas: AtletaEmCampo[] = [];

  for (const mandante of [true, false]) {
    const clube = mandante ? snapshot.homeClub : snapshot.awayClub;
    const lado = mandante ? snapshot.homeSide : snapshot.awaySide;
    const jogadores = new Map(clube.players.map((p) => [p.id, p]));
    const bases = resolverPosicoesBase(lado.tactics, lado.club);
    lado.onPitchIds.forEach((id, indice) => {
      if (lado.redCardedIds.has(id)) return;
      const jogador = jogadores.get(id);
      if (!jogador) return;
      atletas.push({
        id,
        indice,
        clubId: clube.id,
        mandante,
        doUsuario: clube.id === snapshot.userClubId,
        goleiro: indice === 0,
        numero: jogador.shirtNumber ?? indice + 1,
        nome: nomeCurtoNoCampo(jogador.shortName),
        folego: Math.round(lado.staminaById[id] ?? 80),
        amarelo: lado.yellowCardedIds.has(id),
        posicao: calcularPosicaoAoVivo(bases[indice] ?? { x: 250, y: 220 }, {
          indice,
          mandante,
          comBola: clubComBola === clube.id,
          bola: bolaPct,
          minuto,
          mentalidade: lado.tactics.mentality,
          largura: lado.tactics.width ?? lado.club.width,
          linhaDefensiva: lado.tactics.defensiveLine ?? lado.club.defensiveLine,
        }),
      });
    });
  }
  return { lance, atletas, bola: projetarNoCampo(bolaPct), clubComBola };
}

export type ModoDeAnimacao = 'completa' | 'simples' | 'estatica';

export interface RitmoDaAnimacao {
  modo: ModoDeAnimacao;
  duracaoMs: number;
}

export function resolverRitmo(
  tipo: TipoLanceDoCampo | null,
  velocidade: GameSettings['matchSpeed'],
  visual: EffectiveMatchVisualSettings
): RitmoDaAnimacao {
  const { tickDelayMs, skipAnimation } = resolveMatchPlaybackConfig(velocidade);
  if (visual.reducedMotion || !visual.playerMotion || skipAnimation || tickDelayMs <= 0) {
    return { modo: 'estatica', duracaoMs: 0 };
  }
  // O resumo não pausa em gols, então ali o gol segue o ritmo do relógio.
  if (tipo === 'goal' && velocidade !== 'summary') return { modo: 'completa', duracaoMs: DURACAO_GOL_MS };
  if (velocidade === '1x' || velocidade === '2x') {
    return { modo: 'completa', duracaoMs: Math.min(tickDelayMs, getBallMotionDurationMs(visual, velocidade)) };
  }
  if (velocidade === '4x' || velocidade === 'highlights') {
    return { modo: 'simples', duracaoMs: Math.min(tickDelayMs, getBallMotionDurationMs(visual, velocidade)) };
  }
  return { modo: 'estatica', duracaoMs: 0 };
}

type Curva = 'linear' | 'desacelera' | 'suave';

interface TrechoDaBola {
  de: Ponto;
  para: Ponto;
  inicio: number;
  fim: number;
  curva: Curva;
  altura: number;
  rastro: TipoLanceDoCampo | null;
}

interface MovimentoDoAtleta {
  atleta: AtletaEmCampo;
  de: Ponto;
  para: Ponto;
  chegada: number;
  chuteEm: number | null;
}

export interface RoteiroDoCampo {
  modo: ModoDeAnimacao;
  duracaoMs: number;
  lance: LanceExibido | null;
  destino: Ponto;
  trechos: TrechoDaBola[];
  movimentos: MovimentoDoAtleta[];
  fimDaBola: number;
  rastro: boolean;
  clarao: boolean;
}

export interface EstadoAnterior {
  bola: Ponto;
  posicoes: ReadonlyMap<string, Ponto>;
}

function aplicarCurva(curva: Curva, t: number): number {
  if (curva === 'desacelera') return 1 - (1 - t) * (1 - t);
  if (curva === 'suave') return t * t * (3 - 2 * t);
  return t;
}

function maisProximo(atletas: AtletaEmCampo[], alvo: Ponto, filtro: (a: AtletaEmCampo) => boolean) {
  let melhor: AtletaEmCampo | undefined;
  let menor = Infinity;
  for (const a of atletas) {
    if (!filtro(a)) continue;
    const d = distancia(a.posicao, alvo);
    if (d < menor) {
      menor = d;
      melhor = a;
    }
  }
  return melhor;
}

/** Ponto ao lado da bola, atrás dela no sentido do lance, para o boneco não cobrir a bola. */
function junto(alvo: Ponto, direcao: Ponto, recuo: number): Ponto {
  const n = Math.hypot(direcao.x, direcao.y) || 1;
  return {
    x: limitar(alvo.x - (direcao.x / n) * recuo, 30, 730),
    // A bola fica na altura dos pés, sem cobrir o número.
    y: limitar(alvo.y - (direcao.y / n) * recuo - 10, 36, 404),
  };
}

export function espessuraDoRastro(tipo: TipoLanceDoCampo, xg?: number): number {
  if (!ehFinalizacao(tipo)) return tipo === 'corner' ? 3.5 : 3;
  if (typeof xg !== 'number' || !Number.isFinite(xg)) return 4.5;
  return 3 + limitar(xg / 0.6, 0, 1) * 4;
}

export function montarRoteiro(
  cena: CenaDoCampo,
  anterior: EstadoAnterior | null,
  ritmo: RitmoDaAnimacao,
  visual: EffectiveMatchVisualSettings,
  velocidade: GameSettings['matchSpeed']
): RoteiroDoCampo {
  const { lance, atletas } = cena;
  const destino = cena.bola;
  const anima = ritmo.modo !== 'estatica' && ritmo.duracaoMs > 0 && anterior !== null && !visual.reducedMotion;
  const modo: ModoDeAnimacao = anima ? ritmo.modo : 'estatica';
  const encena = modo === 'completa';
  const origem = lance?.origem ? projetarNoCampo(lance.origem) : null;

  const papeis = new Map<string, { alvo: Ponto; chegada: number; chuteEm: number | null }>();
  const trechos: TrechoDaBola[] = [];
  let fimDaBola = 1;

  if (anima && anterior) {
    if (lance && origem && distancia(origem, destino) > 0.5) {
      const tipo = lance.tipo;
      fimDaBola = encena && tipo === 'goal' ? 0.72 : encena && tipo === 'foul' ? 0.6 : 1;
      let inicio = 0;
      if (distancia(anterior.bola, origem) > 8) {
        inicio = encena ? 0.2 : 0.25;
        trechos.push({ de: anterior.bola, para: origem, inicio: 0, fim: inicio, curva: 'suave', altura: 0, rastro: null });
      }
      const direcao = { x: destino.x - origem.x, y: destino.y - origem.y };
      const livre = (a: AtletaEmCampo) => !papeis.has(a.id);
      const doTime = (a: AtletaEmCampo) => livre(a) && !a.goleiro && a.clubId === lance.clubId;
      const rival = (a: AtletaEmCampo) => livre(a) && !a.goleiro && a.clubId !== lance.clubId;
      // Com um id gravado, só esse atleta participa; sem id, a encenação usa o mais próximo.
      const escolher = (id: string | undefined, alvo: Ponto, filtro: (a: AtletaEmCampo) => boolean) =>
        id ? atletas.find((a) => a.id === id && livre(a)) : maisProximo(atletas, alvo, filtro);
      const escalar = (a: AtletaEmCampo | undefined, alvo: Ponto, chegada: number, chuteEm: number | null = null) => {
        if (a) papeis.set(a.id, { alvo, chegada: Math.max(0.15, chegada), chuteEm });
      };
      const trecho = (de: Ponto, para: Ponto, i: number, f: number, curva: Curva, altura: number, rastro: TipoLanceDoCampo) =>
        trechos.push({ de, para, inicio: i, fim: f, curva, altura: encena ? altura : 0, rastro });

      if (!encena) {
        trecho(origem, destino, inicio, fimDaBola, 'linear', 0, tipo);
      } else if (tipo === 'pass') {
        escalar(maisProximo(atletas, origem, doTime), junto(origem, direcao, 12), inicio, inicio);
        escalar(maisProximo(atletas, destino, doTime), junto(destino, direcao, -12), fimDaBola);
        if (lance.perdaDeBola) {
          const adversario = maisProximo(atletas, origem, rival);
          if (adversario) {
            const recuo = { x: adversario.mandante ? 1 : -1, y: 0 };
            escalar(adversario, junto(origem, recuo, 48), fimDaBola);
          }
        }
        trecho(origem, destino, inicio, fimDaBola, 'desacelera', 0, tipo);
      } else if (tipo === 'foul') {
        escalar(maisProximo(atletas, destino, doTime), junto(destino, direcao, -12), fimDaBola);
        trecho(origem, destino, inicio, fimDaBola, 'desacelera', 0, tipo);
      } else if (tipo === 'corner') {
        escalar(maisProximo(atletas, origem, doTime), junto(origem, direcao, 10), inicio, inicio);
        escalar(maisProximo(atletas, destino, doTime), junto(destino, direcao, -12), fimDaBola);
        trecho(origem, destino, inicio, fimDaBola, 'linear', 1, tipo);
      } else {
        const finalizador = escolher(lance.finalizadorId, origem, doTime);
        const assistente =
          tipo === 'goal' && !lance.penalti && lance.assistenteId && finalizador
            ? escolher(lance.assistenteId, origem, doTime)
            : undefined;
        let pontoDoChute = origem;
        let momentoDoChute = inicio;
        if (assistente && assistente.id !== finalizador?.id) {
          const comprimento = distancia(origem, destino);
          pontoDoChute = interpolar(origem, destino, Math.min(0.3, 45 / comprimento));
          momentoDoChute = inicio + (fimDaBola - inicio) * 0.4;
          escalar(assistente, junto(origem, direcao, 12), inicio, inicio);
          trecho(origem, pontoDoChute, inicio, momentoDoChute, 'desacelera', 0, 'pass');
        }
        escalar(finalizador, junto(pontoDoChute, direcao, 12), momentoDoChute, momentoDoChute);
        if (tipo === 'save') {
          const goleiro = escolher(
            lance.goleiroId,
            destino,
            (a) => livre(a) && a.goleiro && a.clubId !== lance.clubId
          );
          escalar(goleiro, junto(destino, direcao, -10), fimDaBola);
        }
        trecho(pontoDoChute, destino, momentoDoChute, fimDaBola, 'linear', tipo === 'shot' ? 0.45 : 0.3, tipo);
      }
    } else if (distancia(anterior.bola, destino) > 0.5) {
      trechos.push({ de: anterior.bola, para: destino, inicio: 0, fim: 1, curva: 'suave', altura: 0, rastro: null });
    }
  }

  const referencia = getPlayerMotionDurationMs(visual, 0, velocidade) || 1;
  const movimentos = atletas.map((atleta): MovimentoDoAtleta => {
    const papel = papeis.get(atleta.id);
    const para = papel?.alvo ?? atleta.posicao;
    const de = (anima && anterior?.posicoes.get(atleta.id)) || para;
    const relativo = limitar(getPlayerMotionDurationMs(visual, atleta.folego, velocidade) / referencia, 0.6, 1);
    return {
      atleta,
      de,
      para,
      chegada: papel?.chegada ?? (encena ? relativo * fimDaBola : 1),
      chuteEm: papel?.chuteEm ?? null,
    };
  });

  return {
    modo,
    duracaoMs: anima ? ritmo.duracaoMs : 0,
    lance,
    destino,
    trechos,
    movimentos,
    fimDaBola,
    rastro: anima && visual.ballTrail,
    clarao: encena && visual.goalImpact && lance?.tipo === 'goal' && origem !== null,
  };
}

export interface AtletaNoQuadro {
  atleta: AtletaEmCampo;
  x: number;
  y: number;
  pose: PoseJogador;
  /** 1 olhando para a direita, -1 para a esquerda. */
  sentido: 1 | -1;
}

export interface RastroNoQuadro {
  de: Ponto;
  para: Ponto;
  tipo: TipoLanceDoCampo;
  espessura: number;
  opacidade: number;
}

export interface QuadroDoCampo {
  atletas: AtletaNoQuadro[];
  bola: Ponto;
  altura: number;
  rastros: RastroNoQuadro[];
  clarao: number;
  terminou: boolean;
}

export function amostrarQuadro(roteiro: RoteiroDoCampo, decorridoMs: number): QuadroDoCampo {
  const t = roteiro.duracaoMs > 0 ? limitar(decorridoMs / roteiro.duracaoMs, 0, 1) : 1;
  const terminou = t >= 1;

  let bola = roteiro.destino;
  let altura = 0;
  const rastros: RastroNoQuadro[] = [];
  if (!terminou) {
    const atual = roteiro.trechos.find((tr) => t < tr.fim);
    if (atual) {
      const u = limitar((t - atual.inicio) / (atual.fim - atual.inicio), 0, 1);
      bola = interpolar(atual.de, atual.para, aplicarCurva(atual.curva, u));
      altura = atual.altura * Math.sin(Math.PI * u);
    }
    if (roteiro.rastro) {
      const opacidade = t <= roteiro.fimDaBola ? 0.8 : 0.8 * (1 - (t - roteiro.fimDaBola) / (1 - roteiro.fimDaBola));
      for (const tr of roteiro.trechos) {
        if (!tr.rastro || t <= tr.inicio) continue;
        const u = limitar((t - tr.inicio) / (tr.fim - tr.inicio), 0, 1);
        rastros.push({
          de: tr.de,
          para: interpolar(tr.de, tr.para, aplicarCurva(tr.curva, u)),
          tipo: tr.rastro,
          espessura: espessuraDoRastro(tr.rastro, roteiro.lance?.xg),
          opacidade,
        });
      }
    }
  }

  const clarao =
    roteiro.clarao && !terminou && t >= roteiro.fimDaBola
      ? 1 - (t - roteiro.fimDaBola) / (1 - roteiro.fimDaBola)
      : 0;

  const janelaChute = roteiro.duracaoMs > 0 ? Math.min(0.3, 140 / roteiro.duracaoMs) : 0;
  const atletas = roteiro.movimentos.map((m): AtletaNoQuadro => {
    const u = limitar(t / m.chegada, 0, 1);
    const p = interpolar(m.de, m.para, aplicarCurva('suave', u));
    let pose: PoseJogador = 'parado';
    let sentido: 1 | -1 = m.atleta.mandante ? 1 : -1;
    if (!terminou && roteiro.modo === 'completa') {
      if (m.chuteEm !== null && t >= m.chuteEm - janelaChute / 3 && t <= m.chuteEm + janelaChute) {
        pose = 'chute';
        if (Math.abs(roteiro.destino.x - p.x) > 2) sentido = roteiro.destino.x > p.x ? 1 : -1;
      } else if (u < 1 && distancia(m.de, m.para) > 6) {
        pose = Math.floor(decorridoMs / 90 + m.atleta.indice) % 2 === 0 ? 'corrida1' : 'corrida2';
        if (Math.abs(m.para.x - m.de.x) > 6) sentido = m.para.x > m.de.x ? 1 : -1;
      }
    }
    return { atleta: m.atleta, x: p.x, y: p.y, pose, sentido };
  });
  atletas.sort((a, b) => a.y - b.y);

  return { atletas, bola, altura, rastros, clarao, terminou };
}

export function guardarEstado(quadro: QuadroDoCampo): EstadoAnterior {
  return {
    bola: quadro.bola,
    posicoes: new Map(quadro.atletas.map((a) => [a.atleta.id, { x: a.x, y: a.y }])),
  };
}

/**
 * Atleta tocado. `ponto` em coordenadas do campo e `escala` em px de tela por unidade.
 * O lado do usuário tem prioridade dentro do raio, pois só ele reage ao toque.
 */
export function encontrarAtletaNoPonto(
  atletas: readonly AtletaNoQuadro[],
  ponto: Ponto,
  escala: number
): AtletaEmCampo | null {
  if (!(escala > 0)) return null;
  const raio = Math.max(RAIO_MINIMO_CLIQUE_PX / escala, 18);
  let doUsuario: AtletaEmCampo | null = null;
  let rival: AtletaEmCampo | null = null;
  let menorUsuario = raio;
  let menorRival = raio;
  for (const a of atletas) {
    const d = distancia(a, ponto);
    if (a.atleta.doUsuario) {
      if (d <= menorUsuario) {
        menorUsuario = d;
        doUsuario = a.atleta;
      }
    } else if (d <= menorRival) {
      menorRival = d;
      rival = a.atleta;
    }
  }
  return doUsuario ?? rival;
}

/** Faixa de desgaste do gramado, em passos de 10 minutos. */
export function faixaDeDesgaste(minuto: number): number {
  return Math.floor(limitar(minuto, 0, 90) / 10) * 10;
}

export interface Uniforme {
  camisa: string;
  detalhe: string;
  calcao: string;
}

type Rgb = readonly [number, number, number];

function lerCor(hex: string | undefined): Rgb | null {
  const limpo = (hex ?? '').replace('#', '').trim();
  const cheio = limpo.length === 3 ? limpo.replace(/./g, (c) => c + c) : limpo;
  if (!/^[0-9a-f]{6}$/i.test(cheio)) return null;
  const n = parseInt(cheio, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Distância perceptual aproximada ("redmean"), de 0 a cerca de 765. */
export function distanciaDeCor(a: string, b: string): number {
  const ca = lerCor(a);
  const cb = lerCor(b);
  if (!ca || !cb) return a === b ? 0 : Infinity;
  const media = (ca[0] + cb[0]) / 2;
  const dr = ca[0] - cb[0];
  const dg = ca[1] - cb[1];
  const db = ca[2] - cb[2];
  return Math.sqrt((2 + media / 256) * dr * dr + 4 * dg * dg + (2 + (255 - media) / 256) * db * db);
}

export function corClara(hex: string): boolean {
  const c = lerCor(hex);
  return c ? (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000 > 165 : false;
}

const DISTANCIA_MINIMA_UNIFORME = 170;
const RESERVAS = ['#F8FAFC', '#111827', '#F59E0B', '#38BDF8', '#E11D48'];

/** Uniformes dos dois times. Se as camisas se confundem, o visitante troca de cor. */
export function resolverUniformes(
  casa: { primary: string; secondary: string },
  fora: { primary: string; secondary: string }
): { casa: Uniforme; fora: Uniforme } {
  const montar = (camisa: string, detalhe: string): Uniforme => {
    const contraste = corClara(camisa) ? '#111827' : '#F8FAFC';
    const d = distanciaDeCor(camisa, detalhe) >= 110 ? detalhe : contraste;
    return { camisa, detalhe: d, calcao: d };
  };
  const camisaCasa = casa.primary || '#1D4ED8';
  const camisaFora = fora.primary || '#DC2626';
  const uniformeCasa = montar(camisaCasa, casa.secondary || '#F8FAFC');
  if (distanciaDeCor(camisaCasa, camisaFora) >= DISTANCIA_MINIMA_UNIFORME) {
    return { casa: uniformeCasa, fora: montar(camisaFora, fora.secondary || '#F8FAFC') };
  }
  const alternativa =
    fora.secondary && distanciaDeCor(camisaCasa, fora.secondary) >= DISTANCIA_MINIMA_UNIFORME
      ? fora.secondary
      : RESERVAS.reduce((a, b) => (distanciaDeCor(camisaCasa, b) > distanciaDeCor(camisaCasa, a) ? b : a));
  return { casa: uniformeCasa, fora: montar(alternativa, camisaFora) };
}

export interface EntradaDaReproducao {
  passo: { chave: string; partida: string; avancou: boolean };
  cena: CenaDoCampo;
  visual: EffectiveMatchVisualSettings;
  velocidade: GameSettings['matchSpeed'];
}

/**
 * Estado da reprodução fora do React. Um passo novo interrompe o anterior;
 * mudanças no mesmo passo só atualizam o quadro final.
 */
export function criarReproducao() {
  let chave: string | null = null;
  let partida: string | null = null;
  let roteiro: RoteiroDoCampo | null = null;
  let inicioMs = 0;
  let assinatura = '';

  const quadroEm = (agoraMs: number): QuadroDoCampo | null =>
    roteiro ? amostrarQuadro(roteiro, agoraMs - inicioMs) : null;

  return {
    quadroEm,
    get roteiro() {
      return roteiro;
    },
    /** Devolve true quando há animação a reproduzir. */
    atualizar(entrada: EntradaDaReproducao, agoraMs: number): boolean {
      const { passo, cena, visual, velocidade } = entrada;
      const novaAssinatura = cena.atletas
        .map((a) => `${a.id}:${a.posicao.x},${a.posicao.y}:${a.folego}:${a.amarelo ? 1 : 0}`)
        .join('|');
      const atual = quadroEm(agoraMs);

      if (passo.chave === chave && roteiro && atual) {
        if (novaAssinatura === assinatura && !(visual.reducedMotion && roteiro.duracaoMs > 0)) {
          return !atual.terminou;
        }
        assinatura = novaAssinatura;
        roteiro = montarRoteiro(cena, null, { modo: 'estatica', duracaoMs: 0 }, visual, velocidade);
        return false;
      }

      const anima = passo.avancou && atual !== null && partida === passo.partida;
      const ritmo: RitmoDaAnimacao = anima
        ? resolverRitmo(cena.lance?.tipo ?? null, velocidade, visual)
        : { modo: 'estatica', duracaoMs: 0 };
      roteiro = montarRoteiro(cena, atual ? guardarEstado(atual) : null, ritmo, visual, velocidade);
      chave = passo.chave;
      partida = passo.partida;
      assinatura = novaAssinatura;
      inicioMs = agoraMs;
      return roteiro.duracaoMs > 0;
    },
  };
}

/**
 * Ajustes do monitor de qualidade para o campo. Navegadores limitados a 30 fps
 * (economia de bateria) levam o dobro de 16,7 ms por quadro sem estarem lentos;
 * o rebaixamento só ocorre abaixo de cerca de 25 fps. O nível 'dom' volta ao SVG.
 */
export const MONITOR_DO_CAMPO = { slowRatio: 2.4, minLevel: 'dom' } as const;
