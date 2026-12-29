import {
  corClara,
  corDoFolego,
  resolverUniformes,
  type AtletaEmCampo,
  type AtletaNoQuadro,
  type PoseJogador,
  type Uniforme,
} from '../../../game/matchPresentation/cenaDoCampo';
import { resolvePlayer3DAppearance, type PlayerAppearanceInput } from '../../../game/playerAppearance';
import { resolveCharacterStyle, resolveGoalkeeperKitColors } from '../stageAppearance';

type Ctx = CanvasRenderingContext2D;

/** Subconjunto do cache de sprites da base de canvas. */
export interface CacheDeSprites {
  get(
    key: string,
    width: number,
    height: number,
    pixelRatio: number,
    draw: (ctx: Ctx, width: number, height: number) => void
  ): { canvas: HTMLCanvasElement; width: number; height: number } | null;
}

export interface RecursosDeDesenho {
  cache: CacheDeSprites;
  /** px CSS por unidade lógica do campo. */
  escala: number;
  pixelRatio: number;
  sombras: boolean;
  maxSprites: number;
}

export interface AparenciaDoAtleta {
  chave: string;
  uniforme: Uniforme;
  pele: string;
  cabelo: string | null;
  cabeloVolumoso: boolean;
  goleiro: boolean;
}

const FONTE = '"Plus Jakarta Sans", sans-serif';
const LADO = 52;

export function criarAparencias(
  atletas: readonly AtletaEmCampo[],
  casa: { colors: { primary: string; secondary: string }; players: readonly PlayerAppearanceInput[] },
  fora: { colors: { primary: string; secondary: string }; players: readonly PlayerAppearanceInput[] },
  memoria: Map<string, { pele: string; cabelo: string | null; volumoso: boolean }>
): Map<string, AparenciaDoAtleta> {
  const uniformes = resolverUniformes(casa.colors, fora.colors);
  const goleiro = (u: Uniforme): Uniforme => {
    const kit = resolveGoalkeeperKitColors(u.camisa);
    return { camisa: kit.primary, detalhe: kit.secondary, calcao: kit.shorts };
  };
  const kits = {
    casa: uniformes.casa,
    fora: uniformes.fora,
    golCasa: goleiro(uniformes.casa),
    golFora: goleiro(uniformes.fora),
  };
  const jogadores = new Map([...casa.players, ...fora.players].map((p) => [p.id, p]));
  const resultado = new Map<string, AparenciaDoAtleta>();
  for (const a of atletas) {
    let tracos = memoria.get(a.id);
    if (!tracos) {
      const jogador = jogadores.get(a.id);
      const ap = resolvePlayer3DAppearance(jogador ?? { id: a.id, name: a.nome });
      tracos = {
        pele: resolveCharacterStyle(a.id, { skinTone: ap.skinTone }).skinHex,
        cabelo: ap.hairStyle === 'calvo' ? null : ap.hairColor,
        volumoso: ap.hairStyle === 'afro' || ap.hairStyle === 'dreads' || ap.hairStyle === 'trancas',
      };
      memoria.set(a.id, tracos);
    }
    const uniforme = a.mandante
      ? a.goleiro ? kits.golCasa : kits.casa
      : a.goleiro ? kits.golFora : kits.fora;
    resultado.set(a.id, {
      chave: `${a.id}|${a.numero}|${a.doUsuario ? 1 : 0}|${uniforme.camisa}|${uniforme.detalhe}|${tracos.pele}|${tracos.cabelo}`,
      uniforme,
      pele: tracos.pele,
      cabelo: tracos.cabelo,
      cabeloVolumoso: tracos.volumoso,
      goleiro: a.goleiro,
    });
  }
  return resultado;
}

function elipse(ctx: Ctx, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function membro(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, largura: number, cor: string) {
  ctx.strokeStyle = cor;
  ctx.lineWidth = largura;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// [pé de trás x, y], [pé da frente x, y], [mão de trás x, y], [mão da frente x, y], inclinação
const POSES: Record<PoseJogador, readonly number[]> = {
  parado: [-4.5, 16, 4.5, 16, -11, 6, 11, 6, 0],
  corrida1: [-10, 13, 9, 16, 12, 1, -13, 5, 2],
  corrida2: [7, 13.5, -8, 15.5, -12, 1, 13, 3, 2],
  chute: [-4, 16.5, 16, 8, -14, -2, 12, 0, -1.5],
};

/** Desenha o boneco centrado na origem, olhando para `sentido`. */
export function desenharBoneco(
  ctx: Ctx,
  ap: AparenciaDoAtleta,
  atleta: Pick<AtletaEmCampo, 'numero' | 'doUsuario'>,
  pose: PoseJogador,
  sentido: 1 | -1,
  sombras: boolean
) {
  const [tx, ty, fx, fy, mx, my, nx, ny, inc] = POSES[pose];
  const { camisa, detalhe, calcao } = ap.uniforme;
  const contorno = atleta.doUsuario ? '#FFFFFF' : 'rgba(226,232,240,0.75)';
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (sombras) {
    ctx.fillStyle = 'rgba(2,8,6,0.45)';
    elipse(ctx, 2, 16.5, 14, 5);
    ctx.fill();
  }
  // Anel no chão: mais forte no time do usuário.
  ctx.strokeStyle = atleta.doUsuario ? 'rgba(255,255,255,0.95)' : 'rgba(226,232,240,0.4)';
  ctx.lineWidth = atleta.doUsuario ? 2.4 : 1.2;
  elipse(ctx, 0, 16, 13, 5);
  ctx.stroke();

  ctx.save();
  ctx.scale(sentido, 1);
  const perna = (hx: number, px: number, py: number) => {
    membro(ctx, hx, 7, px, py, 6.4, 'rgba(5,10,8,0.7)');
    membro(ctx, hx, 7, px, py, 4.6, ap.pele);
    membro(ctx, hx + (px - hx) * 0.5, 7 + (py - 7) * 0.5, px, py, 4.8, detalhe);
    membro(ctx, px, py, px + 2.4, py, 3.6, '#0B0F14');
  };
  perna(-3.5, tx, ty);
  perna(3.5, fx, fy);

  ctx.fillStyle = calcao;
  ctx.strokeStyle = 'rgba(5,10,8,0.8)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.rect(-7.5, 5, 15, 5.5);
  ctx.fill();
  ctx.stroke();

  const braco = (sx: number, hx: number, hy: number) => {
    membro(ctx, sx + inc, -4, hx, hy, 6, 'rgba(5,10,8,0.7)');
    membro(ctx, sx + inc, -4, hx, hy, 4.2, ap.goleiro ? camisa : ap.pele);
    membro(ctx, sx + inc, -4, (sx + inc + hx) / 2, (-4 + hy) / 2, 5.4, camisa);
    if (ap.goleiro) {
      ctx.fillStyle = '#F8FAFC';
      elipse(ctx, hx, hy, 2.8, 2.8);
      ctx.fill();
    }
  };
  braco(-7, mx, my);
  braco(7, nx, ny);

  ctx.translate(inc, 0);
  ctx.beginPath();
  ctx.moveTo(-9.5, -5);
  ctx.quadraticCurveTo(-9.5, -9, -5, -9);
  ctx.lineTo(5, -9);
  ctx.quadraticCurveTo(9.5, -9, 9.5, -5);
  ctx.lineTo(8, 7);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fillStyle = camisa;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = detalhe;
  ctx.fillRect(-10, -10, 3.6, 18);
  ctx.fillRect(6.4, -10, 3.6, 18);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(-10, 3, 20, 5);
  ctx.restore();
  ctx.strokeStyle = contorno;
  ctx.lineWidth = atleta.doUsuario ? 2 : 1.1;
  ctx.stroke();

  // Cabeça vista de cima em leve ângulo.
  ctx.fillStyle = ap.pele;
  ctx.strokeStyle = 'rgba(5,10,8,0.85)';
  ctx.lineWidth = 1.3;
  elipse(ctx, 1, -12.5, 6.2, 6);
  ctx.fill();
  ctx.stroke();
  if (ap.cabelo) {
    ctx.fillStyle = ap.cabelo;
    const r = ap.cabeloVolumoso ? 7.4 : 6.2;
    elipse(ctx, -0.4, -14.6, r, ap.cabeloVolumoso ? 6 : 4.6);
    ctx.fill();
  }
  ctx.restore();

  // O número fica fora do espelhamento.
  const texto = String(atleta.numero);
  const x = inc * sentido;
  ctx.font = `800 ${texto.length > 1 ? 10.5 : 11.5}px ${FONTE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const clara = corClara(camisa);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = clara ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.85)';
  ctx.strokeText(texto, x, 0);
  ctx.fillStyle = clara ? '#0B1220' : '#FFFFFF';
  ctx.fillText(texto, x, 0);
  ctx.restore();
}

function desenharNome(ctx: Ctx, nome: string, largura: number, doUsuario: boolean) {
  ctx.fillStyle = 'rgba(7,13,24,0.8)';
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 0.8;
  ctx.fillRect(0.5, 0.5, largura - 1, 12);
  ctx.strokeRect(0.5, 0.5, largura - 1, 12);
  ctx.font = `700 9px ${FONTE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = doUsuario ? '#FFFFFF' : '#E2E8F0';
  ctx.fillText(nome, largura / 2, 7, largura - 6);
}

export function desenharAtleta(ctx: Ctx, item: AtletaNoQuadro, ap: AparenciaDoAtleta, r: RecursosDeDesenho) {
  const { atleta, x, y, sentido } = item;
  // Com cache pequeno, só a pose parada e o chute entram, para não despejar sprites a cada quadro.
  const folgado = r.maxSprites >= 120;
  const pose: PoseJogador =
    !folgado && (item.pose === 'corrida1' || item.pose === 'corrida2') ? 'parado' : item.pose;
  const lado = Math.ceil(LADO * r.escala);
  const sprite = r.cache.get(`boneco|${ap.chave}|${pose}|${sentido}|${r.sombras ? 1 : 0}`, lado, lado, r.pixelRatio, (c, w) => {
    c.translate(w / 2, w / 2);
    c.scale(w / LADO, w / LADO);
    desenharBoneco(c, ap, atleta, pose, sentido, r.sombras);
  });
  if (sprite) {
    ctx.drawImage(sprite.canvas, x - LADO / 2, y - LADO / 2, LADO, LADO);
  } else {
    ctx.save();
    ctx.translate(x, y);
    desenharBoneco(ctx, ap, atleta, item.pose, sentido, r.sombras);
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(x - 14, y + 22, 28, 3.2);
  ctx.fillStyle = corDoFolego(atleta.folego);
  ctx.fillRect(x - 14, y + 22, Math.max(3, Math.min(28, (atleta.folego / 100) * 28)), 3.2);

  if (atleta.amarelo) {
    ctx.fillStyle = '#FFC53D';
    ctx.strokeStyle = '#0B1220';
    ctx.lineWidth = 1;
    ctx.fillRect(x + 10, y - 20, 6.5, 9);
    ctx.strokeRect(x + 10, y - 20, 6.5, 9);
  }

  const largura = Math.round(Math.max(36, atleta.nome.length * 5.8 + 10));
  const nomeY = y + (atleta.indice % 2 === 0 ? 27 : 38);
  const nome = folgado
    ? r.cache.get(
        `nome|${atleta.nome}|${atleta.doUsuario ? 1 : 0}`,
        Math.ceil(largura * r.escala),
        Math.ceil(13 * r.escala),
        r.pixelRatio,
        (c, w, h) => {
          c.scale(w / largura, h / 13);
          desenharNome(c, atleta.nome, largura, atleta.doUsuario);
        }
      )
    : null;
  if (nome) {
    ctx.drawImage(nome.canvas, x - largura / 2, nomeY, largura, 13);
  } else {
    ctx.save();
    ctx.translate(x - largura / 2, nomeY);
    desenharNome(ctx, atleta.nome, largura, atleta.doUsuario);
    ctx.restore();
  }
}
