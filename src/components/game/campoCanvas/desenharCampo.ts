import type { QualitySettings } from '../../../canvas';
import {
  CAMPO_ALTURA,
  CAMPO_LARGURA,
  calcularEnquadramento,
  type Enquadramento,
  type QuadroDoCampo,
} from '../../../game/matchPresentation/cenaDoCampo';
import { ehFinalizacao } from '../../../game/matchPresentation/lancesDoCampo';
import type { EffectiveMatchVisualSettings } from '../../../game/matchPresentation/matchVisualSettings';
import type { PitchWeatherVisuals } from '../../../game/matchPresentation/pitchWeatherVisuals';
import { desenharAtleta, type AparenciaDoAtleta, type RecursosDeDesenho } from './spritesJogadores';

type Ctx = CanvasRenderingContext2D;
type Paradas = ReadonlyArray<readonly [number, string]>;

export interface FundoDoCampo {
  clima: PitchWeatherVisuals;
  /** Cor da faixa de torcida; nula sem atmosfera. */
  corTorcida: string | null;
}

export function chaveDoFundo({ clima, corTorcida }: FundoDoCampo): string {
  return [clima.weatherId, clima.turfBase, clima.turfStripe, clima.wearOpacity, clima.wetSheenOpacity,
    clima.heatGlowOpacity, clima.cloudTintOpacity, corTorcida ?? ''].join('|');
}

function aplicar(ctx: Ctx, e: Enquadramento) {
  ctx.translate(e.deslocX, e.deslocY);
  ctx.scale(e.escala, e.escala);
}

function comParadas(g: CanvasGradient, paradas: Paradas): CanvasGradient {
  for (const [o, cor] of paradas) g.addColorStop(o, cor);
  return g;
}

/** Gradiente radial elíptico equivalente ao objectBoundingBox do SVG. */
function elipseRadial(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, paradas: Paradas) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  ctx.fillStyle = comParadas(ctx.createRadialGradient(0, 0, 0, 0, 0, 1), paradas);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function retanguloRadial(ctx: Ctx, fx: number, fy: number, fr: number, paradas: Paradas, alfa = 1) {
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.scale(CAMPO_LARGURA, CAMPO_ALTURA);
  ctx.fillStyle = comParadas(ctx.createRadialGradient(fx, fy, 0, fx, fy, fr), paradas);
  ctx.fillRect(0, 0, 1, 1);
  ctx.restore();
}

const DESGASTE: Paradas = [[0, 'rgba(78,59,34,0.9)'], [0.7, 'rgba(63,50,29,0.35)'], [1, 'rgba(63,50,29,0)']];

/** Camada estática: gramado, faixas, desgaste, clima, linhas, gols e vinheta. */
export function desenharFundo(ctx: Ctx, largura: number, altura: number, fundo: FundoDoCampo, detalhes: boolean) {
  const e = calcularEnquadramento(largura, altura);
  if (e.escala <= 0) return;
  const { clima } = fundo;
  ctx.save();
  aplicar(ctx, e);
  ctx.beginPath();
  ctx.rect(0, 0, CAMPO_LARGURA, CAMPO_ALTURA);
  ctx.clip();

  ctx.fillStyle = clima.turfBase;
  ctx.fillRect(0, 0, CAMPO_LARGURA, CAMPO_ALTURA);
  ctx.fillStyle = clima.turfStripe;
  for (let i = 0; i < 8; i++) ctx.fillRect(i * 95, 0, 48, CAMPO_ALTURA);

  if (detalhes) {
    // Textura leve e determinística, paga uma vez na camada em cache.
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let i = 0; i < 4; i++) ctx.fillRect(0, i * 110, CAMPO_LARGURA, 55);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < 700; i++) ctx.fillRect((i * 197.3) % CAMPO_LARGURA, (i * 83.7 + (i % 7) * 31) % CAMPO_ALTURA, 1.5, 1.5);
  }

  if (clima.wearOpacity > 0.01) {
    ctx.save();
    ctx.globalAlpha = clima.wearOpacity;
    elipseRadial(ctx, 380, 220, 145, 72, DESGASTE);
    elipseRadial(ctx, 64, 220, 34, 44, DESGASTE);
    elipseRadial(ctx, 696, 220, 34, 44, DESGASTE);
    ctx.restore();
  }
  if (clima.wetSheenOpacity > 0) {
    ctx.save();
    ctx.globalAlpha = clima.wetSheenOpacity;
    ctx.scale(CAMPO_LARGURA, CAMPO_ALTURA);
    ctx.fillStyle = comParadas(ctx.createLinearGradient(0, 0, 1, 1), [
      [0, 'rgba(186,230,253,0.65)'], [0.48, 'rgba(224,242,254,0.08)'], [1, 'rgba(56,189,248,0.45)'],
    ]);
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();
  }
  if (clima.heatGlowOpacity > 0) {
    retanguloRadial(ctx, 0.76, 0.16, 0.64, [[0, 'rgba(253,230,138,0.85)'], [1, 'rgba(245,158,11,0)']], clima.heatGlowOpacity);
  }
  if (clima.cloudTintOpacity > 0) {
    ctx.globalAlpha = clima.cloudTintOpacity;
    ctx.fillStyle = '#0B192C';
    ctx.fillRect(0, 0, CAMPO_LARGURA, CAMPO_ALTURA);
  }
  if (fundo.corTorcida) {
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = fundo.corTorcida;
    ctx.fillRect(0, 0, CAMPO_LARGURA, 8);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(237,243,238,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 712, 392);
  ctx.beginPath();
  ctx.moveTo(380, 24);
  ctx.lineTo(380, 416);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(380, 220, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(237,243,238,0.7)';
  for (const [x, r] of [[380, 3], [100, 2.2], [660, 2.2]]) {
    ctx.beginPath();
    ctx.arc(x, 220, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeRect(24, 116, 104, 208);
  ctx.strokeRect(24, 168, 40, 104);
  ctx.strokeRect(632, 116, 104, 208);
  ctx.strokeRect(696, 168, 40, 104);

  for (const x of [12, 736]) {
    ctx.fillStyle = 'rgba(237,243,238,0.12)';
    ctx.fillRect(x, 186, 12, 68);
    ctx.strokeStyle = 'rgba(237,243,238,0.22)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let y = 194; y < 254; y += 8) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + 12, y);
    }
    ctx.moveTo(x + 6, 186);
    ctx.lineTo(x + 6, 254);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(237,243,238,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 186, 12, 68);
  }

  retanguloRadial(ctx, 0.5, 0.12, 0.55, [[0, 'rgba(220,252,231,0.07)'], [1, 'rgba(220,252,231,0)']]);
  retanguloRadial(ctx, 0.5, 0.48, 0.64, [
    [0.52, 'rgba(3,10,7,0)'], [0.82, 'rgba(3,10,7,0.22)'], [1, 'rgba(2,7,5,0.48)'],
  ]);
  ctx.restore();
}

export interface CenaDesenhavel {
  visual: EffectiveMatchVisualSettings;
  aparencias: ReadonlyMap<string, AparenciaDoAtleta>;
  mandanteComBola: boolean;
  corAtaque: string;
  corPressao: string;
  intensidadePressao: number;
  corFaixaEvento: string | null;
  chuva: PitchWeatherVisuals['rainStreaks'];
}

const RAIO_BOLA = 7;

function pentagono(ctx: Ctx, cx: number, cy: number, r: number, giro: number) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = giro + (i * 2 * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

function desenharBola(ctx: Ctx, x: number, y: number, altura: number, girar: boolean, zoom: number) {
  const elevacao = altura * 34;
  const r = RAIO_BOLA * zoom * (1 + altura * 0.55);
  ctx.fillStyle = `rgba(4,15,10,${0.5 - altura * 0.22})`;
  ctx.beginPath();
  ctx.ellipse(x + 2 + altura * 6, y + 5, 7 * (1 - altura * 0.25), 3.6 * (1 - altura * 0.25), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y - elevacao);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = comParadas(ctx.createRadialGradient(-r * 0.35, -r * 0.4, 0, 0, 0, r * 1.2), [
    [0, '#FFFFFF'], [0.56, '#EEF2F6'], [1, '#94A3B8'],
  ]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  const giro = girar ? (x + y) * 0.08 : 0;
  ctx.fillStyle = '#111827';
  pentagono(ctx, 0, 0, r * 0.4, giro);
  for (let i = 0; i < 5; i++) {
    const a = giro + (i * 2 * Math.PI) / 5 - Math.PI / 2;
    pentagono(ctx, Math.cos(a) * r, Math.sin(a) * r, r * 0.32, a);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

/** Camada dinâmica, sobre o fundo em cache. */
export function desenharQuadro(
  ctx: Ctx,
  e: Enquadramento,
  cena: CenaDesenhavel,
  quadro: QuadroDoCampo,
  recursos: RecursosDeDesenho,
  qualidade: Pick<QualitySettings, 'effects' | 'effectScale'>
) {
  if (e.escala <= 0) return;
  const { visual } = cena;
  const { x, y } = quadro.bola;
  ctx.save();
  aplicar(ctx, e);
  ctx.beginPath();
  ctx.rect(0, 0, CAMPO_LARGURA, CAMPO_ALTURA);
  ctx.clip();

  ctx.globalAlpha = 0.06;
  ctx.fillStyle = cena.corAtaque;
  ctx.fillRect(cena.mandanteComBola ? 380 : 24, 24, 356, 392);
  ctx.globalAlpha = 1;

  if (visual.pressureField) {
    const k = cena.intensidadePressao;
    ctx.globalAlpha = 0.045 + k * 0.08;
    ctx.fillStyle = cena.corPressao;
    ctx.beginPath();
    ctx.ellipse(x, y, 38 + k * 24, 24 + k * 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (visual.cameraEmphasis && qualidade.effects) {
    elipseRadial(ctx, x, y, 82, 48, [[0, 'rgba(255,255,255,0.24)'], [1, 'rgba(255,255,255,0)']]);
  }
  if (cena.corFaixaEvento && !visual.reducedMotion) {
    ctx.globalAlpha = quadro.terminou ? 0.12 : 0.9;
    ctx.fillStyle = cena.corFaixaEvento;
    ctx.fillRect(24, 24, 712, 5);
    ctx.globalAlpha = 1;
  }

  // Em telas estreitas, amplia um pouco bonecos e bola.
  const zoom = Math.max(1, Math.min(1.15, 0.55 / e.escala));
  const recursosZoom = zoom > 1 ? { ...recursos, escala: recursos.escala * zoom } : recursos;
  for (const item of quadro.atletas) {
    const ap = cena.aparencias.get(item.atleta.id);
    if (!ap) continue;
    if (zoom === 1) {
      desenharAtleta(ctx, item, ap, recursos);
    } else {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.scale(zoom, zoom);
      ctx.translate(-item.x, -item.y);
      desenharAtleta(ctx, item, ap, recursosZoom);
      ctx.restore();
    }
  }

  if (visual.ballTrail && qualidade.effects) {
    ctx.lineCap = 'round';
    for (const rastro of quadro.rastros) {
      const chute = ehFinalizacao(rastro.tipo);
      const cor = rastro.tipo === 'goal' ? '#FFC53D' : chute ? '#F59E0B' : cena.corAtaque;
      ctx.globalAlpha = rastro.opacidade * (0.6 + 0.4 * qualidade.effectScale);
      ctx.beginPath();
      ctx.moveTo(rastro.de.x, rastro.de.y);
      ctx.lineTo(rastro.para.x, rastro.para.y);
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = rastro.espessura + 2;
      ctx.stroke();
      if (chute || rastro.tipo === 'corner') ctx.setLineDash([8, 5]);
      ctx.strokeStyle = cor;
      ctx.lineWidth = rastro.espessura;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = cor;
      ctx.beginPath();
      ctx.arc(rastro.de.x, rastro.de.y, chute ? 4.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  desenharBola(ctx, x, y, quadro.altura, !visual.reducedMotion, zoom);

  if (cena.chuva.length > 0 && qualidade.effects) {
    const total = Math.ceil(cena.chuva.length * qualidade.effectScale);
    ctx.strokeStyle = '#CFE9FF';
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.globalAlpha = cena.chuva[0].opacity;
    ctx.beginPath();
    for (let i = 0; i < total; i++) {
      const g = cena.chuva[i];
      ctx.moveTo(g.x1, g.y1);
      ctx.lineTo(g.x2, g.y2);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (visual.goalImpact && qualidade.effects && quadro.clarao > 0) {
    ctx.globalAlpha = 0.2 * quadro.clarao;
    ctx.fillStyle = '#FFC53D';
    ctx.fillRect(24, 24, 712, 392);
    ctx.globalAlpha = quadro.clarao;
    ctx.strokeStyle = '#FFC53D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 12 + (1 - quadro.clarao) * 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
