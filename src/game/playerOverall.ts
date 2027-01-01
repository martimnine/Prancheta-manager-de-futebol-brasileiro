import type { Player, PlayerAttributes, PlayerPosition } from './types';

/**
 * Overall CALCULADO a partir dos atributos (fonte única de verdade).
 *
 * O overall gravado no jogador (`player.overall`) é um CACHE derivado:
 * ele nunca é a origem do número. Quem manda são os atributos; qualquer
 * mudança de atributo deve ser seguida de `withCalculatedOverall`.
 *
 * A fórmula usa pesos por posição sobre o núcleo (PAC/CHU/PAS/DRI/DEF/FIS)
 * e, para goleiro, GOL. Os atributos cognitivos/físicos secundários
 * (VIS/DEC/LDR e os estendidos) entram com peso pequeno. Os pesos foram
 * calibrados para que um jogador gerado na faixa antiga (reputação -6/-12)
 * continue caindo na mesma faixa de overall, sem quebrar o balanceamento.
 */

const CORE_WEIGHTS: Record<PlayerPosition, Partial<Record<keyof PlayerAttributes, number>>> = {
  GK: { gk: 0.52, def: 0.1, phy: 0.12, pac: 0.06, pas: 0.08, dec: 0.06, ldr: 0.06 },
  CB: { def: 0.3, phy: 0.22, pac: 0.14, heading: 0.08, marking: 0.08, dec: 0.06, ldr: 0.06, pas: 0.06 },
  LB: { pac: 0.22, def: 0.2, pas: 0.14, crossing: 0.1, dri: 0.1, phy: 0.1, marking: 0.08, staminaAttr: 0.06 },
  RB: { pac: 0.22, def: 0.2, pas: 0.14, crossing: 0.1, dri: 0.1, phy: 0.1, marking: 0.08, staminaAttr: 0.06 },
  DM: { def: 0.24, phy: 0.18, pas: 0.2, marking: 0.1, dec: 0.1, pac: 0.08, vis: 0.1 },
  CM: { pas: 0.26, vis: 0.16, dri: 0.14, pac: 0.12, sho: 0.1, def: 0.1, dec: 0.12 },
  AM: { pas: 0.24, dri: 0.22, vis: 0.18, sho: 0.12, pac: 0.1, dec: 0.08, firstTouch: 0.06 },
  LW: { pac: 0.24, dri: 0.22, sho: 0.14, pas: 0.14, crossing: 0.1, movement: 0.08, phy: 0.08 },
  RW: { pac: 0.24, dri: 0.22, sho: 0.14, pas: 0.14, crossing: 0.1, movement: 0.08, phy: 0.08 },
  ST: { sho: 0.3, phy: 0.16, pac: 0.16, dri: 0.12, heading: 0.08, movement: 0.08, firstTouch: 0.1 },
};

function attrValue(attrs: PlayerAttributes, key: keyof PlayerAttributes): number | null {
  const v = attrs[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Média ponderada dos atributos relevantes para a posição (0-100, sem arredondar). */
export function weightedAttributeScore(position: PlayerPosition, attrs: PlayerAttributes): number {
  const weights = CORE_WEIGHTS[position];
  let sum = 0;
  let totalWeight = 0;
  for (const [key, w] of Object.entries(weights)) {
    const v = attrValue(attrs, key as keyof PlayerAttributes);
    if (v === null) continue;
    sum += v * w;
    totalWeight += w;
  }
  if (totalWeight <= 0) return 0;
  return sum / totalWeight;
}

/**
 * Overall exibido/jogado: média ponderada na escala histórica do jogo.
 *
 * Os atributos de geração já nascem ancorados na faixa antiga (reputação
 * -6/-12, com bônus de posição como DEF de zagueiro = âncora + 8). A média
 * ponderada crua ficaria ~3-4 pontos acima dessa âncora. Além disso, cada
 * posição tem um viés médio próprio porque os bônus de geração não são
 * uniformes (ex.: o CM recebe menos bônus que o CB; o GK tem GOL alto mas
 * PAC/CHU baixos). O ajuste por posição abaixo apenas centraliza cada
 * posição na mesma escala histórica, preservando o ordenamento dentro da
 * posição (atributos melhores => overall maior) e a faixa 45-96.
 */
const POSITION_ADJUSTMENT: Record<PlayerPosition, number> = {
  GK: 3,
  CB: -2,
  LB: -1,
  RB: -1,
  DM: 0,
  CM: 4,
  AM: 0,
  LW: 0,
  RW: 0,
  ST: 0,
};

export function calculateOverall(position: PlayerPosition, attrs: PlayerAttributes): number {
  const raw = weightedAttributeScore(position, attrs);
  const normalized = raw - 4 + POSITION_ADJUSTMENT[position];
  return Math.max(45, Math.min(96, Math.round(normalized)));
}

/** Recalcula o overall de um jogador a partir dos atributos atuais dele. */
export function withCalculatedOverall(player: Player): Player {
  const overall = calculateOverall(player.position, player.attributes);
  return overall === player.overall ? player : { ...player, overall };
}

/**
 * Aplica um delta de atributo (evolução/declínio) e recalcula o overall.
 * É o substituto do antigo fluxo "overall manda, atributos seguem":
 * agora os atributos mudam primeiro e o overall é consequência.
 */
export function applyAttributeDelta(player: Player, delta: number): Player {
  if (delta === 0) return player;
  const clampAttr = (n: number) => Math.max(12, Math.min(97, Math.round(n)));
  const a = player.attributes;
  const next: PlayerAttributes = {
    ...a,
    pac: clampAttr(a.pac + delta),
    sho: clampAttr(a.sho + delta),
    pas: clampAttr(a.pas + delta),
    dri: clampAttr(a.dri + delta),
    def: clampAttr(a.def + delta),
    phy: clampAttr(a.phy + delta),
    vis: clampAttr(a.vis + delta),
    dec: clampAttr(a.dec + delta),
    ldr: clampAttr(a.ldr + delta),
    gk: clampAttr(a.gk + (a.gk >= 40 ? delta : 0)),
  };
  if (a.crossing !== undefined) next.crossing = clampAttr(a.crossing + delta);
  if (a.longShot !== undefined) next.longShot = clampAttr(a.longShot + delta);
  if (a.firstTouch !== undefined) next.firstTouch = clampAttr(a.firstTouch + delta);
  if (a.movement !== undefined) next.movement = clampAttr(a.movement + delta);
  if (a.staminaAttr !== undefined) next.staminaAttr = clampAttr(a.staminaAttr + delta);
  if (a.heading !== undefined) next.heading = clampAttr(a.heading + delta);
  if (a.marking !== undefined) next.marking = clampAttr(a.marking + delta);
  return withCalculatedOverall({ ...player, attributes: next });
}
