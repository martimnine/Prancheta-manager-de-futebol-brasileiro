import * as THREE from 'three';

export type TattooRegion = 'arm_l' | 'arm_r' | 'neck';

const MAX_CACHE_ENTRIES = 160;
const tattooTextureCache = new Map<string, THREE.CanvasTexture>();

function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function regionHasTattoo(region: TattooRegion, style: string): boolean {
  switch (style) {
    case 'nenhuma':
      return false;
    case 'antebraco_dir':
      return region === 'arm_r';
    case 'manga_esq':
      return region === 'arm_l';
    case 'manga_dir':
      return region === 'arm_r';
    case 'duas_mangas':
      return region === 'arm_l' || region === 'arm_r';
    case 'mangas_e_pescoco':
      return region === 'arm_l' || region === 'arm_r' || region === 'neck';
    default:
      return false;
  }
}

function inkColor(alpha: number): string {
  const clamped = Math.max(0.55, Math.min(0.78, alpha));
  return `rgba(22, 28, 36, ${clamped.toFixed(2)})`;
}

function drawSportBands(
  ctx: CanvasRenderingContext2D,
  yStart: number,
  yEnd: number,
  rng: () => number,
) {
  const bandCount = 2 + Math.floor(rng() * 3);
  const span = Math.max(24, yEnd - yStart);
  for (let i = 0; i < bandCount; i++) {
    const y = yStart + (span * (i + 0.35)) / bandCount + (rng() - 0.5) * 10;
    const thickness = i === 0 ? 10 + rng() * 12 : 4 + rng() * 7;
    ctx.fillStyle = inkColor(0.62 + rng() * 0.14);
    ctx.fillRect(0, y, 256, thickness);

    // Thin accent pinstripe beside main band
    ctx.fillStyle = inkColor(0.56 + rng() * 0.12);
    ctx.fillRect(0, y + thickness + 4, 256, 2.5);
  }
}

function drawGeometricDiamondBand(
  ctx: CanvasRenderingContext2D,
  centerY: number,
  bandHeight: number,
  rng: () => number,
) {
  const count = 4 + Math.floor(rng() * 4);
  const step = 256 / count;
  const halfH = bandHeight * 0.5;

  ctx.strokeStyle = inkColor(0.68 + rng() * 0.08);
  ctx.lineWidth = 3;

  // Horizontal framing lines
  ctx.beginPath();
  ctx.moveTo(0, centerY - halfH);
  ctx.lineTo(256, centerY - halfH);
  ctx.moveTo(0, centerY + halfH);
  ctx.lineTo(256, centerY + halfH);
  ctx.stroke();

  for (let i = 0; i < count; i++) {
    const cx = (i + 0.5) * step;
    const hw = step * 0.44;
    ctx.beginPath();
    ctx.moveTo(cx, centerY - halfH + 2);
    ctx.lineTo(cx + hw, centerY);
    ctx.lineTo(cx, centerY + halfH - 2);
    ctx.lineTo(cx - hw, centerY);
    ctx.closePath();

    if ((i + Math.floor(rng() * 2)) % 2 === 0) {
      ctx.fillStyle = inkColor(0.58 + rng() * 0.14);
      ctx.fill();
    }
    ctx.stroke();

    // Inner dot / mini diamond
    ctx.fillStyle = inkColor(0.72);
    ctx.beginPath();
    ctx.arc(cx, centerY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTribalWaves(
  ctx: CanvasRenderingContext2D,
  yStart: number,
  yEnd: number,
  rng: () => number,
) {
  const rows = 3 + Math.floor(rng() * 3);
  const span = Math.max(30, yEnd - yStart);

  for (let r = 0; r < rows; r++) {
    const baseY = yStart + ((r + 0.5) / rows) * span;
    const amp = 10 + rng() * 14;
    const freq = 2 + Math.floor(rng() * 3);
    const phase = rng() * Math.PI * 2;

    ctx.strokeStyle = inkColor(0.62 + rng() * 0.14);
    ctx.lineWidth = 4.5 + rng() * 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 8) {
      const t = (x / 256) * Math.PI * 2 * freq + phase;
      const y = baseY + Math.sin(t) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Sharp tribal thorn accents
    ctx.fillStyle = inkColor(0.64 + rng() * 0.12);
    const thorns = freq * 2;
    for (let k = 0; k < thorns; k++) {
      const tx = ((k + 0.5) / thorns) * 256;
      const dir = k % 2 === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(tx - 7, baseY);
      ctx.lineTo(tx, baseY + dir * (amp + 9));
      ctx.lineTo(tx + 7, baseY);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawBlackworkChevron(
  ctx: CanvasRenderingContext2D,
  yStart: number,
  yEnd: number,
  rng: () => number,
) {
  const chevrons = 3 + Math.floor(rng() * 3);
  const stepY = (yEnd - yStart) / chevrons;
  const peaks = 4;
  const segW = 256 / peaks;

  for (let i = 0; i < chevrons; i++) {
    const y = yStart + i * stepY + stepY * 0.5;
    const depth = 12 + rng() * 10;
    ctx.strokeStyle = inkColor(0.64 + rng() * 0.12);
    ctx.lineWidth = i % 2 === 0 ? 6 : 3;
    ctx.beginPath();
    for (let p = 0; p <= peaks; p++) {
      const x = p * segW;
      const py = p % 2 === 0 ? y - depth * 0.5 : y + depth * 0.5;
      if (p === 0) ctx.moveTo(x, py);
      else ctx.lineTo(x, py);
    }
    ctx.stroke();
  }
}

function drawDotworkShading(
  ctx: CanvasRenderingContext2D,
  yStart: number,
  yEnd: number,
  rng: () => number,
) {
  const dots = 90 + Math.floor(rng() * 70);
  ctx.fillStyle = inkColor(0.56);
  for (let i = 0; i < dots; i++) {
    const x = rng() * 256;
    const y = yStart + rng() * (yEnd - yStart);
    const radius = 1 + rng() * 1.8;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNeckTattoo(ctx: CanvasRenderingContext2D, rng: () => number) {
  const variant = Math.floor(rng() * 3);

  if (variant === 0) {
    // Stylized geometric wings / laurels on both sides of the neck
    ctx.strokeStyle = inkColor(0.66);
    ctx.fillStyle = inkColor(0.6);
    ctx.lineWidth = 3;
    for (const cx of [64, 192]) {
      for (let i = 0; i < 4; i++) {
        const y = 78 + i * 24;
        const w = 34 - i * 4;
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.quadraticCurveTo(cx - w, y - 10, cx - w * 1.15, y - 22);
        ctx.quadraticCurveTo(cx - w * 0.45, y - 6, cx, y + 6);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.quadraticCurveTo(cx + w, y - 10, cx + w * 1.15, y - 22);
        ctx.quadraticCurveTo(cx + w * 0.45, y - 6, cx, y + 6);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (variant === 1) {
    // Clean geometric diamond collar band around the neck
    drawGeometricDiamondBand(ctx, 134, 42, rng);
    drawDotworkShading(ctx, 98, 172, rng);
  } else {
    // Minimalist blackwork script / sharp emblem on side neck
    ctx.strokeStyle = inkColor(0.7);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const baseX of [48, 160]) {
      ctx.beginPath();
      ctx.moveTo(baseX, 140);
      ctx.bezierCurveTo(baseX + 18, 108, baseX + 34, 160, baseX + 52, 118);
      ctx.stroke();

      ctx.fillStyle = inkColor(0.65);
      ctx.beginPath();
      ctx.moveTo(baseX + 26, 84);
      ctx.lineTo(baseX + 36, 102);
      ctx.lineTo(baseX + 26, 116);
      ctx.lineTo(baseX + 16, 102);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawArmTattoo(
  ctx: CanvasRenderingContext2D,
  style: string,
  rng: () => number,
) {
  const isForearmOnly = style === 'antebraco_dir';
  const yStart = isForearmOnly ? 124 : 20;
  const yEnd = 244;

  // Pick a deterministic composition archetype (0: geometric blackwork, 1: tribal/waves, 2: sport bands + chevron)
  const archetype = Math.floor(rng() * 3);

  drawDotworkShading(ctx, yStart, yEnd, rng);

  if (archetype === 0) {
    drawSportBands(ctx, yStart + 6, yStart + (yEnd - yStart) * 0.32, rng);
    drawGeometricDiamondBand(
      ctx,
      yStart + (yEnd - yStart) * 0.56,
      isForearmOnly ? 44 : 58,
      rng,
    );
    drawBlackworkChevron(ctx, yStart + (yEnd - yStart) * 0.72, yEnd - 8, rng);
  } else if (archetype === 1) {
    drawTribalWaves(ctx, yStart + 8, yEnd - 24, rng);
    drawSportBands(ctx, yEnd - 44, yEnd - 6, rng);
  } else {
    drawBlackworkChevron(ctx, yStart + 8, yStart + (yEnd - yStart) * 0.45, rng);
    drawSportBands(ctx, yStart + (yEnd - yStart) * 0.44, yStart + (yEnd - yStart) * 0.72, rng);
    drawGeometricDiamondBand(ctx, yEnd - 28, 34, rng);
  }
}

/**
 * Generates (and caches) a 256×256 procedural tattoo CanvasTexture blended over the player's skin tone.
 * Returns `null` when the requested region has no tattoo for the given style.
 */
export function getOrCreateTattooTexture(
  skinHex: string,
  region: TattooRegion,
  style: string,
  seed: number,
): THREE.CanvasTexture | null {
  if (!style || !regionHasTattoo(region, style)) {
    return null;
  }
  if (typeof document === 'undefined') {
    return null;
  }

  const normalizedSkin = (skinHex || '#CE9267').trim().toLowerCase();
  const normalizedSeed = Math.floor(Number.isFinite(seed) ? seed : 1) >>> 0;
  // Quantize seed to 32 visual variants per style/region to maximize cache reuse while keeping strong variety
  const variantBucket = normalizedSeed % 32;
  const cacheKey = `${normalizedSkin}|${region}|${style}|${variantBucket}`;

  const cached = tattooTextureCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  // 1. Base skin tone
  ctx.fillStyle = skinHex || '#CE9267';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle organic skin shading gradient so tattoo blends smoothly
  const skinShade = ctx.createLinearGradient(0, 0, 256, 0);
  skinShade.addColorStop(0, 'rgba(0, 0, 0, 0.04)');
  skinShade.addColorStop(0.5, 'rgba(255, 255, 255, 0.03)');
  skinShade.addColorStop(1, 'rgba(0, 0, 0, 0.04)');
  ctx.fillStyle = skinShade;
  ctx.fillRect(0, 0, 256, 256);

  // 2. Deterministic tattoo ink artwork
  const regionSalt = region === 'arm_l' ? 1013 : region === 'arm_r' ? 2027 : 3037;
  const rng = createSeededRng((variantBucket + 1) * 2654435761 + regionSalt);

  if (region === 'neck') {
    drawNeckTattoo(ctx, rng);
  } else {
    drawArmTattoo(ctx, style, rng);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.userData.__cachedTattooTexture = true;
  texture.needsUpdate = true;

  // Bounded LRU-like eviction to prevent unbounded GPU memory growth
  if (tattooTextureCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = tattooTextureCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldestTex = tattooTextureCache.get(oldestKey);
      tattooTextureCache.delete(oldestKey);
      oldestTex?.dispose();
    }
  }
  tattooTextureCache.set(cacheKey, texture);

  return texture;
}
