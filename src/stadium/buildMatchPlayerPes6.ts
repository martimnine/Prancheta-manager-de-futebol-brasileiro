import * as THREE from 'three';
import {
  getDryFitPbrMaps,
  getHairPbrMaps,
  getHeroBootPbrMaps,
  getLeatherPbrMaps,
  getSkinPbrMaps,
  isCachedStylizedTexture,
  type StylizedPbrMapSet,
} from '../3d/stylizedPbrTextures';

export const MATCH_PLAYER_VISUAL_SCALE = 2.1;
const BASE_PELVIS_Y = 0.92;

export type JerseyPattern =
  | 'vertical_stripes'
  | 'horizontal_hoops'
  | 'tricolor_chest'
  | 'diagonal_sash'
  | 'raglan_sleeves'
  | 'solid_trim';

const SKIN_TONES = [
  '#F2C9A5',
  '#E0AC82',
  '#C68B59',
  '#9A633C',
  '#6E4226',
] as const;

const HAIR_TONES = [
  '#171412',
  '#3A2618',
  '#6E4B2A',
  '#B8924A',
] as const;

const BOOT_TONES = [
  '#111317',
  '#1E293B',
  '#0F172A',
] as const;

const BOOT_ACCENT_TONES = [
  '#F8FAFC',
  '#FACC15',
  '#38BDF8',
  '#F43F5E',
] as const;

const ALL_PATTERNS: readonly JerseyPattern[] = [
  'vertical_stripes',
  'horizontal_hoops',
  'tricolor_chest',
  'diagonal_sash',
  'raglan_sleeves',
  'solid_trim',
] as const;

function parseHexRgb(hex: string, fallback = '#1E293B'): [number, number, number] {
  const clean = (hex || '').trim().replace(/^#/, '');
  const full =
    /^[0-9a-fA-F]{6}$/.test(clean)
      ? clean
      : /^[0-9a-fA-F]{3}$/.test(clean)
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : fallback.replace(/^#/, '');
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function isLightHex(hex: string): boolean {
  const [r, g, b] = parseHexRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.62;
}

function rgbDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function normalizeClubKey(value: string | undefined): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function resolveClubJerseyPattern(
  clubId?: string,
  shortName?: string,
  clubName?: string,
): JerseyPattern {
  const keys = [normalizeClubKey(clubId), normalizeClubKey(shortName), normalizeClubKey(clubName)]
    .filter(Boolean)
    .join(' | ');

  if (/\b(spfc|sao paulo|saopaulo|spo|fortaleza|for|santa cruz|sta)\b/.test(keys)) {
    return 'tricolor_chest';
  }
  if (/\b(fla|flamengo|vit|vitoria|spt|sport|criciuma|cri)\b/.test(keys)) {
    return 'horizontal_hoops';
  }
  if (/\b(vas|vasco|riv|river|river plate|ponte preta|pon)\b/.test(keys)) {
    return 'diagonal_sash';
  }
  if (
    /\b(gre|gremio|cam|atletico mg|atletico mineiro|galo|bot|botafogo|flu|fluminense|bah|bahia|cap|athletico|juv|juventude|cea|ceara|cfc|coritiba|ava|avai|pay|paysandu|pen|penarol|rac|racing|est|estudiantes|atn|atletico nacional|cer|cerro)\b/.test(
      keys,
    )
  ) {
    return 'vertical_stripes';
  }
  if (/\b(rbb|bragantino|red bull|cui|cuiaba|ame|america mg|goi|goias|vil|vila nova)\b/.test(keys)) {
    return 'raglan_sleeves';
  }
  if (
    /\b(pal|palmeiras|cor|corinthians|cru|cruzeiro|int|internacional|san|santos|boc|boca|ind|independiente|oli|olimpia|ldu|col|colo colo|cha|chapecoense|rem|remo)\b/.test(
      keys,
    )
  ) {
    return 'solid_trim';
  }

  let hash = 0;
  for (let i = 0; i < keys.length; i += 1) {
    hash = (hash * 31 + keys.charCodeAt(i)) >>> 0;
  }
  return ALL_PATTERNS[hash % ALL_PATTERNS.length];
}

function resolveRefereeJerseyColor(palette: MatchKitPalette): string {
  if (palette.refereeJersey) return palette.refereeJersey;
  const avoid = [
    palette.homeJersey,
    palette.awayJersey,
    palette.homeGkJersey,
    palette.awayGkJersey,
  ];
  const candidates = ['#111827', '#FACC15', '#06B6D4', '#EC4899'];
  let best = candidates[0];
  let bestMinDist = -1;
  for (const cand of candidates) {
    let minDist = Infinity;
    for (const other of avoid) {
      const d = rgbDistance(cand, other);
      if (d < minDist) minDist = d;
    }
    if (minDist >= 115) return cand;
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      best = cand;
    }
  }
  return best;
}

function drawJerseyMicroWeaveAndAnatomicalAo(ctx: CanvasRenderingContext2D, size: number): void {
  // 1. Subtle dry-fit breathable micro-weave
  ctx.save();
  for (let y = 0; y < size; y += 4) {
    const offset = (y & 4) ? 2 : 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
    for (let x = offset; x < size; x += 4) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.038)';
    for (let x = (offset + 2) % 4; x < size; x += 4) {
      ctx.fillRect(x, y + 2, 1.5, 1.5);
    }
  }

  // 2. Studio top-down lighting gradient (shoulders/chest ~10% brighter, lower hem ~14% darker)
  // Gives sculptural El Gato volume even from the wide TV broadcast camera
  const studioTopGrad = ctx.createLinearGradient(0, 0, 0, size);
  studioTopGrad.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
  studioTopGrad.addColorStop(0.38, 'rgba(255, 255, 255, 0.03)');
  studioTopGrad.addColorStop(0.56, 'rgba(0, 0, 0, 0)');
  studioTopGrad.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
  ctx.fillStyle = studioTopGrad;
  ctx.fillRect(0, 0, size, size);

  // 3. Stylized PES 6 anatomical AO shading for TV camera depth
  // Lateral waist / ribcage shading (u = 0.25 -> x = 64, u = 0.75 -> x = 192)
  const leftWaistAo = ctx.createRadialGradient(size * 0.25, size * 0.62, 6, size * 0.25, size * 0.62, size * 0.22);
  leftWaistAo.addColorStop(0, 'rgba(0, 0, 0, 0.20)');
  leftWaistAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftWaistAo;
  ctx.fillRect(0, 0, size, size);

  const rightWaistAo = ctx.createRadialGradient(size * 0.75, size * 0.62, 6, size * 0.75, size * 0.62, size * 0.22);
  rightWaistAo.addColorStop(0, 'rgba(0, 0, 0, 0.20)');
  rightWaistAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rightWaistAo;
  ctx.fillRect(0, 0, size, size);

  // Subtle under-pec shadow & upper-chest highlight at front center (x = 0 and x = size)
  for (const fx of [0, size]) {
    const chestHighlight = ctx.createRadialGradient(fx, size * 0.28, 4, fx, size * 0.28, size * 0.22);
    chestHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.085)');
    chestHighlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = chestHighlight;
    ctx.fillRect(0, 0, size, size);

    const underPecAo = ctx.createRadialGradient(fx, size * 0.46, 4, fx, size * 0.46, size * 0.19);
    underPecAo.addColorStop(0, 'rgba(0, 0, 0, 0.14)');
    underPecAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = underPecAo;
    ctx.fillRect(0, 0, size, size);
  }

  // Subtle back spine / lower-back contour AO (u = 0.50 -> x = 128)
  const backAo = ctx.createRadialGradient(size * 0.5, size * 0.76, 8, size * 0.5, size * 0.76, size * 0.24);
  backAo.addColorStop(0, 'rgba(0, 0, 0, 0.14)');
  backAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = backAo;
  ctx.fillRect(0, 0, size, size);

  // Soft bottom hem tuck AO
  const hemGrad = ctx.createLinearGradient(0, size * 0.84, 0, size);
  hemGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  hemGrad.addColorStop(1, 'rgba(0, 0, 0, 0.20)');
  ctx.fillStyle = hemGrad;
  ctx.fillRect(0, size * 0.84, size, size * 0.16);

  // 4. Hand-painted stylized fabric fold brushstrokes (chest tension & lateral waist creases)
  const drawFoldStroke = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    width: number,
    shadowAlpha: number,
    highlightAlpha: number,
  ) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${highlightAlpha})`;
    ctx.lineWidth = Math.max(1.2, width * 0.65);
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 2.2);
    ctx.quadraticCurveTo(cx, cy - 2.2, x1, y1 - 2.2);
    ctx.stroke();
  };

  // Chest diagonal tension folds (symmetric across front center x = 0 / size)
  drawFoldStroke(10, 108, 28, 98, 48, 82, 3.2, 0.11, 0.075);
  drawFoldStroke(14, 126, 32, 118, 52, 104, 2.6, 0.09, 0.06);
  drawFoldStroke(size - 10, 108, size - 28, 98, size - 48, 82, 3.2, 0.11, 0.075);
  drawFoldStroke(size - 14, 126, size - 32, 118, size - 52, 104, 2.6, 0.09, 0.06);

  // Lateral waist tuck folds (centered around left x = 64 and right x = 192)
  for (const wx of [64, 192]) {
    drawFoldStroke(wx - 18, 166, wx, 174, wx + 18, 164, 3.0, 0.12, 0.065);
    drawFoldStroke(wx - 22, 192, wx, 202, wx + 22, 190, 3.4, 0.13, 0.065);
    drawFoldStroke(wx - 16, 218, wx, 226, wx + 16, 216, 2.8, 0.11, 0.055);
  }

  // 5. Defined shoulder yoke seam & lateral side seams
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(size, 26);
  ctx.moveTo(64, 26);
  ctx.lineTo(64, size);
  ctx.moveTo(192, 26);
  ctx.lineTo(192, size);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.lineTo(size, 28);
  ctx.stroke();
  ctx.restore();
}

/**
 * Generates a 256x256 authentic football jersey texture for the 10-sided torso cylinder.
 * Includes breathable dry-fit micro-weave, stylized PES 6 anatomical AO, crisp shoulder/collar seams,
 * and a sharper geometric club crest.
 * CylinderGeometry UV mapping:
 * - u = 0.0 / 1.0 (x = 0 / 256): Front center chest (+Z)
 * - u = 0.50 (x = 128): Back center (-Z) — clean solid panel for shirt number legibility
 * - u = 0.90 (x = 228): Player's left chest (-X, +Z) — geometric club crest
 */
export function createJerseyPatternTexture(
  pattern: JerseyPattern,
  primaryHex: string,
  secondaryHex: string,
  accentHex?: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const primary = primaryHex || '#1D4ED8';
    const secondary =
      secondaryHex && rgbDistance(primary, secondaryHex) >= 45
        ? secondaryHex
        : isLightHex(primary)
          ? '#111827'
          : '#F8FAFC';
    const tertiary =
      accentHex && rgbDistance(primary, accentHex) >= 45 && rgbDistance(secondary, accentHex) >= 45
        ? accentHex
        : isLightHex(primary)
          ? '#DC2626'
          : '#111827';

    // Base fill
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, size, size);

    if (pattern === 'vertical_stripes') {
      const stripeCount = 8;
      const stripeW = size / stripeCount;
      ctx.fillStyle = secondary;
      for (let i = 0; i < stripeCount; i += 2) {
        ctx.fillRect(i * stripeW, 0, stripeW, size);
      }
    } else if (pattern === 'horizontal_hoops') {
      const hoopH = 36;
      ctx.fillStyle = secondary;
      for (let y = 20; y < size; y += hoopH * 2) {
        ctx.fillRect(0, y, size, hoopH);
      }
    } else if (pattern === 'tricolor_chest') {
      // Classic horizontal chest band (e.g. Sao Paulo / Fortaleza style)
      ctx.fillStyle = secondary;
      ctx.fillRect(0, 88, size, 26);
      ctx.fillStyle = isLightHex(primary) ? '#F8FAFC' : primary;
      ctx.fillRect(0, 114, size, 8);
      ctx.fillStyle = tertiary;
      ctx.fillRect(0, 122, size, 26);
    } else if (pattern === 'diagonal_sash') {
      // Clean diagonal sash wrapping across front chest (u = 0 / 1)
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, 44);
      ctx.lineTo(76, 256);
      ctx.lineTo(36, 256);
      ctx.lineTo(0, 148);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(200, 0);
      ctx.lineTo(256, 0);
      ctx.lineTo(256, 148);
      ctx.lineTo(188, 0);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(184, 0);
      ctx.lineTo(232, 0);
      ctx.lineTo(256, 68);
      ctx.lineTo(256, 132);
      ctx.closePath();
      ctx.fill();
    } else if (pattern === 'raglan_sleeves') {
      // Contrasting upper shoulder yoke + side athletic panels
      ctx.fillStyle = secondary;
      ctx.fillRect(0, 0, size, 44);
      ctx.fillRect(52, 40, 24, 216);
      ctx.fillRect(180, 40, 24, 216);
    } else {
      // solid_trim: crisp subtle side piping + bottom hem trim
      ctx.fillStyle = secondary;
      ctx.fillRect(58, 28, 12, 228);
      ctx.fillRect(186, 28, 12, 228);
      ctx.fillRect(0, 242, size, 14);
    }

    // Clean solid back panel centered at u = 0.5 (x = 128) for crisp number contrast
    ctx.fillStyle = primary;
    ctx.fillRect(82, 36, 92, 188);

    // Dry-fit micro-weave, stylized anatomical AO & shoulder seams
    drawJerseyMicroWeaveAndAnatomicalAo(ctx, size);

    // Defined collar trim + front V-neck insert (x = 0 and x = 256)
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 0, size, 14);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(0, 14, size, 3);
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(16, 14);
    ctx.lineTo(0, 32);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(size, 14);
    ctx.lineTo(size - 16, 14);
    ctx.lineTo(size, 32);
    ctx.closePath();
    ctx.fill();

    // Sharp geometric club crest on player's left chest (u ~ 0.90 -> x = 228, y = 70)
    const cx = 228;
    const cy = 70;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 12);
    ctx.lineTo(cx + 10, cy - 12);
    ctx.lineTo(cx + 10, cy + 2);
    ctx.lineTo(cx, cy + 14);
    ctx.lineTo(cx - 10, cy + 2);
    ctx.closePath();
    ctx.fillStyle = secondary;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = isLightHex(secondary) ? '#0F172A' : '#F8FAFC';
    ctx.stroke();

    // Inner crest stripe & emblem core
    ctx.fillStyle = primary;
    ctx.fillRect(cx - 6, cy - 8, 12, 9);
    ctx.fillStyle = tertiary;
    ctx.fillRect(cx - 6, cy - 1, 12, 3);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(cx, cy - 5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function createRefereeJerseyTexture(refHex: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const light = isLightHex(refHex);
    const trim = light ? '#111827' : '#334155';
    ctx.fillStyle = refHex;
    ctx.fillRect(0, 0, size, size);

    // Side ventilation panels
    ctx.fillStyle = '#111827';
    ctx.fillRect(58, 32, 12, 224);
    ctx.fillRect(186, 32, 12, 224);

    // Micro-weave, anatomical AO & shoulder seams
    drawJerseyMicroWeaveAndAnatomicalAo(ctx, size);

    // Defined collar + placket
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, size, 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, 16, size, 2);

    // Twin chest pockets with flap seam (front: x ~ 18 and x ~ 214)
    for (const px of [18, 214]) {
      ctx.fillStyle = trim;
      ctx.fillRect(px, 64, 24, 28);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fillRect(px, 72, 24, 3);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px + 1, 65, 22, 26);
    }

    // Crisp FIFA-style referee crest on left chest
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(220, 77, 12, 11);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(220, 77, 12, 11);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a clean, stylized PES 6 face texture (128x128) mapped onto a
 * SphereGeometry head where +Z (front center) sits at u = 0.25 (x = 32), v = 0.50 (y = 64).
 * Adds subtle brows, restrained eyes, nose bridge shadow, and natural lip tint with zero extra draw calls.
 */
function createPes6FaceTexture(skinHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const [r, g, b] = parseHexRgb(skinHex, '#D8A989');
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, size, size);

    const cx = 32; // u = 0.25 -> +Z front center of Three.js SphereGeometry
    const cy = 64;

    // Subtle facial contour & chin/jaw AO
    const browShadow = ctx.createRadialGradient(cx, cy - 3, 2, cx, cy - 3, 15);
    browShadow.addColorStop(0, 'rgba(0, 0, 0, 0.11)');
    browShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = browShadow;
    ctx.fillRect(cx - 18, cy - 18, 36, 30);

    const jawAo = ctx.createLinearGradient(0, cy + 16, 0, size);
    jawAo.addColorStop(0, 'rgba(0, 0, 0, 0)');
    jawAo.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
    ctx.fillStyle = jawAo;
    ctx.fillRect(0, cy + 16, size, size - (cy + 16));

    // Hand-painted under-chin shadow for clean jaw-to-neck definition on stadium zoom
    const chinShadow = ctx.createRadialGradient(cx, cy + 17.5, 1.5, cx, cy + 17.5, 10.5);
    chinShadow.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
    chinShadow.addColorStop(0.65, 'rgba(0, 0, 0, 0.10)');
    chinShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = chinShadow;
    ctx.fillRect(cx - 12, cy + 10, 24, 18);

    // Sculpted, cleaner PES 6 eyebrows (hand-painted arch + subtle brow-ridge highlight)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 8.0, cy - 5.5);
    ctx.quadraticCurveTo(cx - 5.0, cy - 6.6, cx - 2.3, cy - 5.6);
    ctx.moveTo(cx + 2.3, cy - 5.6);
    ctx.quadraticCurveTo(cx + 5.0, cy - 6.6, cx + 8.0, cy - 5.5);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${Math.max(16, Math.round(r * 0.20))}, ${Math.max(12, Math.round(g * 0.16))}, ${Math.max(10, Math.round(b * 0.14))}, 0.86)`;
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 8.4, cy - 6.7);
    ctx.quadraticCurveTo(cx - 5.1, cy - 8.3, cx - 2.1, cy - 6.9);
    ctx.moveTo(cx + 2.1, cy - 6.9);
    ctx.quadraticCurveTo(cx + 5.1, cy - 8.3, cx + 8.4, cy - 6.7);
    ctx.stroke();

    // Discreet hand-painted eyes (soft sclera, dark iris, crisp lash line + subtle white catchlight)
    for (const ex of [cx - 5.0, cx + 5.0]) {
      ctx.fillStyle = 'rgba(244, 240, 236, 0.84)';
      ctx.beginPath();
      ctx.ellipse(ex, cy - 2.2, 2.35, 1.35, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(24, 20, 18, 0.92)';
      ctx.beginPath();
      ctx.arc(ex, cy - 2.2, 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Subtle white specular catchlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
      ctx.beginPath();
      ctx.arc(ex - 0.42, cy - 2.62, 0.42, 0, Math.PI * 2);
      ctx.fill();

      // Subtle upper lash line
      ctx.strokeStyle = 'rgba(20, 15, 13, 0.72)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(ex - 2.4, cy - 3.0);
      ctx.quadraticCurveTo(ex, cy - 3.9, ex + 2.4, cy - 3.0);
      ctx.stroke();
    }

    // Subtle nose bridge & tip shading
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4.4, 2.0, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(cx - 0.8, cy - 2.0, 1.6, 5.2);

    // Natural restrained lip line derived from skin tone
    const lipR = Math.max(24, Math.round(r * 0.72));
    const lipG = Math.max(16, Math.round(g * 0.54));
    const lipB = Math.max(14, Math.round(b * 0.52));
    ctx.strokeStyle = `rgba(${lipR}, ${lipG}, ${lipB}, 0.75)`;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(cx - 3.6, cy + 10.2);
    ctx.quadraticCurveTo(cx, cy + 11.2, cx + 3.6, cy + 10.2);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createBackNumberTexture(shirtNumber: number, jerseyHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    const lightBg = isLightHex(jerseyHex);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 42px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = lightBg ? 'rgba(248, 250, 252, 0.88)' : 'rgba(5, 8, 12, 0.78)';
    const text = String(shirtNumber);
    ctx.strokeText(text, 32, 34);
    ctx.fillStyle = lightBg ? '#0F172A' : '#F8FAFC';
    ctx.fillText(text, 32, 34);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createSculptedBootGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(0.088, 0.072, 0.206, 1, 1, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (z > 0.06) {
      // Chamfered, tapered soccer cleat toe box
      pos.setX(i, x * 0.68);
      if (y > 0) {
        pos.setY(i, y * 0.42);
      } else {
        pos.setY(i, y + 0.006);
      }
    } else if (z > -0.02 && y > 0) {
      // Gentle instep slope
      pos.setX(i, x * 0.90);
      pos.setY(i, y * 0.86);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedBootAccentGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(0.092, 0.024, 0.096, 1, 1, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    if (z > 0.02) {
      pos.setX(i, x * 0.72);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export interface MatchKitPalette {
  homeJersey: string;
  homeShorts: string;
  homeSocks: string;
  homeCollar: string;
  homeGkJersey: string;
  homeGkShorts: string;
  awayJersey: string;
  awayShorts: string;
  awaySocks: string;
  awayCollar: string;
  awayGkJersey: string;
  awayGkShorts: string;
  homePattern?: JerseyPattern;
  awayPattern?: JerseyPattern;
  homeSecondary?: string;
  awaySecondary?: string;
  refereeJersey?: string;
}

export interface MatchPlayerAssetPool {
  geometries: {
    shadow: THREE.BufferGeometry;
    possessionRing: THREE.BufferGeometry;
    pelvisBlock: THREE.BufferGeometry;
    chest: THREE.BufferGeometry;
    shoulderYoke: THREE.BufferGeometry;
    deltoid: THREE.BufferGeometry;
    collar: THREE.BufferGeometry;
    neck: THREE.BufferGeometry;
    head: THREE.BufferGeometry;
    hairBuzz: THREE.BufferGeometry;
    hairClassicCap: THREE.BufferGeometry;
    hairClassicNape: THREE.BufferGeometry;
    hairMohawkCrest: THREE.BufferGeometry;
    hairMediumNape: THREE.BufferGeometry;
    hairAfro: THREE.BufferGeometry;
    hairBun: THREE.BufferGeometry;
    hairHeadband: THREE.BufferGeometry;
    sleeve: THREE.BufferGeometry;
    captainArmband: THREE.BufferGeometry;
    upperArm: THREE.BufferGeometry;
    forearm: THREE.BufferGeometry;
    hand: THREE.BufferGeometry;
    thighShorts: THREE.BufferGeometry;
    shortsStripe: THREE.BufferGeometry;
    thighSkin: THREE.BufferGeometry;
    calfSkin: THREE.BufferGeometry;
    sock: THREE.BufferGeometry;
    sockBand: THREE.BufferGeometry;
    boot: THREE.BufferGeometry;
    bootAccent: THREE.BufferGeometry;
    backNumberPlane: THREE.BufferGeometry;
    shortsNumberPlane: THREE.BufferGeometry;
    cardPlate: THREE.BufferGeometry;
  };
  materials: {
    shadow: THREE.MeshBasicMaterial;
    possessionRing: THREE.MeshBasicMaterial;
    homeJersey: THREE.MeshStandardMaterial;
    homeJerseySolid: THREE.MeshStandardMaterial;
    homeShorts: THREE.MeshStandardMaterial;
    homeSocks: THREE.MeshStandardMaterial;
    homeSockBand: THREE.MeshStandardMaterial;
    homeCollar: THREE.MeshStandardMaterial;
    homeGk: THREE.MeshStandardMaterial;
    homeGkShorts: THREE.MeshStandardMaterial;
    awayJersey: THREE.MeshStandardMaterial;
    awayJerseySolid: THREE.MeshStandardMaterial;
    awayShorts: THREE.MeshStandardMaterial;
    awaySocks: THREE.MeshStandardMaterial;
    awaySockBand: THREE.MeshStandardMaterial;
    awayCollar: THREE.MeshStandardMaterial;
    awayGk: THREE.MeshStandardMaterial;
    awayGkShorts: THREE.MeshStandardMaterial;
    refereeJersey: THREE.MeshStandardMaterial;
    refereeJerseySolid: THREE.MeshStandardMaterial;
    refereeShorts: THREE.MeshStandardMaterial;
    refereeSocks: THREE.MeshStandardMaterial;
    refereeSockBand: THREE.MeshStandardMaterial;
    refereeCollar: THREE.MeshStandardMaterial;
    yellowCard: THREE.MeshBasicMaterial;
    redCard: THREE.MeshBasicMaterial;
    captainArmband: THREE.MeshStandardMaterial;
    gloves: THREE.MeshStandardMaterial;
    skins: THREE.MeshStandardMaterial[];
    headSkins: THREE.MeshStandardMaterial[];
    hairs: THREE.MeshStandardMaterial[];
    boots: THREE.MeshStandardMaterial[];
    bootAccents: THREE.MeshStandardMaterial[];
    homeNumbers: THREE.MeshBasicMaterial[];
    awayNumbers: THREE.MeshBasicMaterial[];
  };
  textures: THREE.CanvasTexture[];
  dispose: () => void;
}

export interface MatchPlayerActor {
  root: THREE.Group;
  shadowMesh: THREE.Mesh;
  possessionRing: THREE.Mesh;
  pelvis: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  cardMesh: THREE.Mesh | null;
  yellowCardMat: THREE.MeshBasicMaterial | null;
  redCardMat: THREE.MeshBasicMaterial | null;
  scale: number;
  heightScale: number;
  slotIndex: number;
  isHome: boolean;
  isGoalKeeper: boolean;
  isLeftFooted: boolean;
  role: 'player' | 'referee';
  kickBlend: number;
}

export interface MatchPlayerPoseInput {
  speed: number;
  phase: number;
  angularVelocity?: number;
  kickProgress?: number;
  passProgress?: number;
  headerProgress?: number;
  tackleProgress?: number;
  trapProgress?: number;
  gkDiveDir?: -1 | 0 | 1;
  gkDiveProgress?: number;
  celebrateTimer?: number;
  cardType?: 'yellow' | 'red' | null;
  cardTimer?: number;
  isGoalKeeper: boolean;
  dt: number;
}

function makeKitMaterial(
  hex: string,
  roughness = 0.52,
  metalness = 0.04,
  map?: THREE.CanvasTexture,
  pbrMaps?: StylizedPbrMapSet,
  bumpScale = 0.014,
  envMapIntensity = 0.65,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(map ? '#FFFFFF' : hex),
    map: map ?? null,
    roughness,
    metalness,
    envMapIntensity,
  });
  if (pbrMaps) {
    mat.bumpMap = pbrMaps.bumpMap;
    mat.bumpScale = bumpScale;
    mat.roughnessMap = pbrMaps.roughnessMap;
  }
  return mat;
}

export function createMatchPlayerAssetPool(palette: MatchKitPalette): MatchPlayerAssetPool {
  const shadow = new THREE.CircleGeometry(1.05, 16);
  shadow.rotateX(-Math.PI / 2);

  const possessionRing = new THREE.RingGeometry(0.95, 1.32, 24);
  possessionRing.rotateX(-Math.PI / 2);

  // Organic 10-sided PES 6 / PS2 athletic proportions (1.0x human meters)
  const pelvisBlock = new THREE.CylinderGeometry(0.168, 0.162, 0.165, 10);
  pelvisBlock.scale(1.09, 1, 0.74);

  const chest = new THREE.CylinderGeometry(0.242, 0.152, 0.47, 10);
  chest.scale(1.14, 1, 0.72);

  // Tapered organic upper shoulder yoke (replaces boxy shoulder block)
  const shoulderYoke = new THREE.CylinderGeometry(0.215, 0.242, 0.115, 10);
  shoulderYoke.scale(1.15, 1, 0.72);

  // Rounded deltoids anchored at armPivot root to close shoulders at all angles
  const deltoid = new THREE.SphereGeometry(0.082, 8, 6);

  const collar = new THREE.CylinderGeometry(0.088, 0.112, 0.055, 10);
  const neck = new THREE.CylinderGeometry(0.054, 0.066, 0.085, 8);

  const head = new THREE.SphereGeometry(0.118, 10, 8);
  head.scale(0.92, 1.08, 0.98);

  // 6 organic PES 6 hairstyle geometries (zero box shapes!)
  const hairBuzz = new THREE.SphereGeometry(0.121, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.54);
  hairBuzz.scale(0.94, 1.04, 1.01);

  const hairClassicCap = new THREE.SphereGeometry(0.126, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
  hairClassicCap.scale(0.96, 1.04, 1.03);

  const hairClassicNape = new THREE.SphereGeometry(
    0.122,
    8,
    6,
    Math.PI * 0.65,
    Math.PI * 0.7,
    Math.PI * 0.36,
    Math.PI * 0.36,
  );
  hairClassicNape.scale(0.94, 1.04, 1.03);

  const hairMohawkCrest = new THREE.CylinderGeometry(0.032, 0.044, 0.14, 6);
  hairMohawkCrest.rotateX(Math.PI * 0.44);
  hairMohawkCrest.scale(0.95, 1.15, 1.1);

  const hairMediumNape = new THREE.SphereGeometry(
    0.130,
    9,
    7,
    Math.PI * 0.58,
    Math.PI * 0.84,
    Math.PI * 0.28,
    Math.PI * 0.48,
  );
  hairMediumNape.scale(0.97, 1.08, 1.06);

  const hairAfro = new THREE.IcosahedronGeometry(0.146, 1);
  hairAfro.scale(1.03, 1.02, 1.03);

  const hairBun = new THREE.SphereGeometry(0.046, 7, 5);
  const hairHeadband = new THREE.CylinderGeometry(0.124, 0.124, 0.026, 10, 1, true);
  hairHeadband.scale(0.96, 1, 1.02);

  const sleeve = new THREE.CylinderGeometry(0.070, 0.058, 0.185, 8);
  const captainArmband = new THREE.CylinderGeometry(0.0645, 0.0625, 0.042, 8);
  const upperArm = new THREE.CylinderGeometry(0.050, 0.043, 0.12, 8);
  const forearm = new THREE.CylinderGeometry(0.044, 0.035, 0.22, 8);
  const hand = new THREE.BoxGeometry(0.054, 0.076, 0.064);

  // Muscular tapered thighs and sculpted calves (LatheGeometry, 8 radial segments)
  const thighShorts = new THREE.CylinderGeometry(0.094, 0.074, 0.25, 8);
  const shortsStripe = new THREE.BoxGeometry(0.016, 0.23, 0.032);

  const thighSkin = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.055, -0.07),
      new THREE.Vector2(0.063, -0.01),
      new THREE.Vector2(0.069, 0.04),
      new THREE.Vector2(0.066, 0.07),
    ],
    8,
  );

  const calfSkin = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.050, -0.05),
      new THREE.Vector2(0.058, 0.01),
      new THREE.Vector2(0.054, 0.05),
    ],
    8,
  );

  const sock = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.040, -0.15),
      new THREE.Vector2(0.046, -0.06),
      new THREE.Vector2(0.057, 0.06),
      new THREE.Vector2(0.054, 0.15),
    ],
    8,
  );

  const sockBand = new THREE.CylinderGeometry(0.058, 0.056, 0.052, 8);
  const boot = createSculptedBootGeometry();
  const bootAccent = createSculptedBootAccentGeometry();
  const backNumberPlane = new THREE.PlaneGeometry(0.24, 0.24);
  const shortsNumberPlane = new THREE.PlaneGeometry(0.075, 0.075);
  const cardPlate = new THREE.BoxGeometry(0.068, 0.096, 0.008);

  const geometries = {
    shadow,
    possessionRing,
    pelvisBlock,
    chest,
    shoulderYoke,
    deltoid,
    collar,
    neck,
    head,
    hairBuzz,
    hairClassicCap,
    hairClassicNape,
    hairMohawkCrest,
    hairMediumNape,
    hairAfro,
    hairBun,
    hairHeadband,
    sleeve,
    captainArmband,
    upperArm,
    forearm,
    hand,
    thighShorts,
    shortsStripe,
    thighSkin,
    calfSkin,
    sock,
    sockBand,
    boot,
    bootAccent,
    backNumberPlane,
    shortsNumberPlane,
    cardPlate,
  };

  const textures: THREE.CanvasTexture[] = [];

  // Shared stylized PBR maps (zero extra draw calls, cached globally)
  const dryFitMaps = getDryFitPbrMaps();
  const skinMaps = getSkinPbrMaps();
  const hairMaps = getHairPbrMaps();
  const leatherMaps = getLeatherPbrMaps();
  const heroBootMaps = getHeroBootPbrMaps();

  // Authentic 256x256 jersey pattern textures (home, away, referee)
  const homePattern = palette.homePattern ?? 'solid_trim';
  const awayPattern = palette.awayPattern ?? 'solid_trim';
  const homeTex = createJerseyPatternTexture(
    homePattern,
    palette.homeJersey,
    palette.homeSecondary ?? palette.homeCollar,
    palette.homeCollar,
  );
  const awayTex = createJerseyPatternTexture(
    awayPattern,
    palette.awayJersey,
    palette.awaySecondary ?? palette.awayCollar,
    palette.awayCollar,
  );
  const refJerseyHex = resolveRefereeJerseyColor(palette);
  const refTex = createRefereeJerseyTexture(refJerseyHex);
  textures.push(homeTex, awayTex, refTex);

  const headSkinMats = SKIN_TONES.map((hex) => {
    const faceTex = createPes6FaceTexture(hex);
    textures.push(faceTex);
    return makeKitMaterial(hex, 0.56 / 0.57, 0.02, faceTex, skinMaps, 0.008, 0.65);
  });

  const buildTeamNumbers = (outfieldHex: string, gkHex: string): THREE.MeshBasicMaterial[] => {
    const mats: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < 11; i += 1) {
      const tex = createBackNumberTexture(i + 1, i === 0 ? gkHex : outfieldHex);
      textures.push(tex);
      mats.push(
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.18,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
    }
    return mats;
  };

  const homeSockBandHex = isLightHex(palette.homeSocks) ? palette.homeJersey : '#F8FAFC';
  const awaySockBandHex = isLightHex(palette.awaySocks) ? palette.awayJersey : '#F8FAFC';
  const refCollarHex = isLightHex(refJerseyHex) ? '#111827' : '#F8FAFC';

  const materials = {
    shadow: new THREE.MeshBasicMaterial({
      color: 0x050b07,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
    possessionRing: new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FACC15'),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
    homeJersey: makeKitMaterial(palette.homeJersey, 0.96, 0.04, homeTex, dryFitMaps, 0.014, 0.62),
    homeJerseySolid: makeKitMaterial(palette.homeJersey, 0.96, 0.04, undefined, dryFitMaps, 0.014, 0.62),
    homeShorts: makeKitMaterial(palette.homeShorts, 1.0, 0.04, undefined, dryFitMaps, 0.014, 0.60),
    homeSocks: makeKitMaterial(palette.homeSocks, 1.0, 0.03, undefined, dryFitMaps, 0.014, 0.58),
    homeSockBand: makeKitMaterial(homeSockBandHex, 0.98, 0.04, undefined, dryFitMaps, 0.014, 0.60),
    homeCollar: makeKitMaterial(palette.homeCollar, 0.96, 0.04, undefined, dryFitMaps, 0.014, 0.62),
    homeGk: makeKitMaterial(palette.homeGkJersey, 0.94, 0.05, undefined, dryFitMaps, 0.014, 0.64),
    homeGkShorts: makeKitMaterial(palette.homeGkShorts, 1.0, 0.04, undefined, dryFitMaps, 0.014, 0.60),
    awayJersey: makeKitMaterial(palette.awayJersey, 0.96, 0.04, awayTex, dryFitMaps, 0.014, 0.62),
    awayJerseySolid: makeKitMaterial(palette.awayJersey, 0.96, 0.04, undefined, dryFitMaps, 0.014, 0.62),
    awayShorts: makeKitMaterial(palette.awayShorts, 1.0, 0.04, undefined, dryFitMaps, 0.014, 0.60),
    awaySocks: makeKitMaterial(palette.awaySocks, 1.0, 0.03, undefined, dryFitMaps, 0.014, 0.58),
    awaySockBand: makeKitMaterial(awaySockBandHex, 0.98, 0.04, undefined, dryFitMaps, 0.014, 0.60),
    awayCollar: makeKitMaterial(palette.awayCollar, 0.96, 0.04, undefined, dryFitMaps, 0.014, 0.62),
    awayGk: makeKitMaterial(palette.awayGkJersey, 0.94, 0.05, undefined, dryFitMaps, 0.014, 0.64),
    awayGkShorts: makeKitMaterial(palette.awayGkShorts, 1.0, 0.04, undefined, dryFitMaps, 0.014, 0.60),
    refereeJersey: makeKitMaterial(refJerseyHex, 0.96, 0.04, refTex, dryFitMaps, 0.014, 0.62),
    refereeJerseySolid: makeKitMaterial(refJerseyHex, 0.96, 0.04, undefined, dryFitMaps, 0.014, 0.62),
    refereeShorts: makeKitMaterial('#111827', 1.0, 0.04, undefined, dryFitMaps, 0.014, 0.60),
    refereeSocks: makeKitMaterial('#111827', 1.0, 0.03, undefined, dryFitMaps, 0.014, 0.58),
    refereeSockBand: makeKitMaterial('#F8FAFC', 0.98, 0.04, undefined, dryFitMaps, 0.014, 0.60),
    refereeCollar: makeKitMaterial(refCollarHex, 0.96, 0.04, undefined, dryFitMaps, 0.014, 0.62),
    yellowCard: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FACC15') }),
    redCard: new THREE.MeshBasicMaterial({ color: new THREE.Color('#EF4444') }),
    captainArmband: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FACC15'),
      emissive: new THREE.Color('#FACC15'),
      emissiveIntensity: 0.12,
      roughness: 0.45,
      metalness: 0.08,
      envMapIntensity: 0.75,
    }),
    gloves: makeKitMaterial('#F8FAFC', 1.0, 0.14, undefined, leatherMaps, 0.014, 1.15),
    skins: SKIN_TONES.map((hex) => makeKitMaterial(hex, 0.56 / 0.57, 0.02, undefined, skinMaps, 0.008, 0.65)),
    headSkins: headSkinMats,
    hairs: HAIR_TONES.map((hex) => makeKitMaterial(hex, 0.94, 0.05, undefined, hairMaps, 0.022, 0.92)),
    boots: BOOT_TONES.map((hex) => makeKitMaterial(hex, 1.0, 0.16, undefined, heroBootMaps, 0.016, 1.25)),
    bootAccents: BOOT_ACCENT_TONES.map((hex) => makeKitMaterial(hex, 1.0, 0.18, undefined, heroBootMaps, 0.014, 1.25)),
    homeNumbers: buildTeamNumbers(palette.homeJersey, palette.homeGkJersey),
    awayNumbers: buildTeamNumbers(palette.awayJersey, palette.awayGkJersey),
  };

  const dispose = () => {
    for (const geo of Object.values(geometries)) {
      geo.dispose();
    }
    materials.shadow.dispose();
    materials.possessionRing.dispose();
    materials.homeJersey.dispose();
    materials.homeJerseySolid.dispose();
    materials.homeShorts.dispose();
    materials.homeSocks.dispose();
    materials.homeSockBand.dispose();
    materials.homeCollar.dispose();
    materials.homeGk.dispose();
    materials.homeGkShorts.dispose();
    materials.awayJersey.dispose();
    materials.awayJerseySolid.dispose();
    materials.awayShorts.dispose();
    materials.awaySocks.dispose();
    materials.awaySockBand.dispose();
    materials.awayCollar.dispose();
    materials.awayGk.dispose();
    materials.awayGkShorts.dispose();
    materials.refereeJersey.dispose();
    materials.refereeJerseySolid.dispose();
    materials.refereeShorts.dispose();
    materials.refereeSocks.dispose();
    materials.refereeSockBand.dispose();
    materials.refereeCollar.dispose();
    materials.yellowCard.dispose();
    materials.redCard.dispose();
    materials.captainArmband.dispose();
    materials.gloves.dispose();
    for (const m of materials.skins) m.dispose();
    for (const m of materials.headSkins) m.dispose();
    for (const m of materials.hairs) m.dispose();
    for (const m of materials.boots) m.dispose();
    for (const m of materials.bootAccents) m.dispose();
    for (const m of materials.homeNumbers) m.dispose();
    for (const m of materials.awayNumbers) m.dispose();
    for (const tex of textures) {
      if (!isCachedStylizedTexture(tex)) {
        tex.dispose();
      }
    }
  };

  return { geometries, materials, textures, dispose };
}

function resolvePhysiqueScale(
  slotIndex: number,
  role: 'player' | 'referee',
): { heightMult: number; widthMult: number } {
  if (role === 'referee') return { heightMult: 1.0, widthMult: 0.98 };
  if (slotIndex === 0) return { heightMult: 1.07, widthMult: 1.04 };
  if (slotIndex === 2 || slotIndex === 3 || slotIndex === 9) {
    return { heightMult: 1.04, widthMult: 1.03 };
  }
  if (slotIndex === 6 || slotIndex === 7 || slotIndex === 10) {
    return { heightMult: 0.95, widthMult: 0.95 };
  }
  return { heightMult: 1.0, widthMult: 1.0 };
}

export function buildMatchPlayerPes6(
  pool: MatchPlayerAssetPool,
  options: {
    isHome: boolean;
    slotIndex: number;
    scale?: number;
    role?: 'player' | 'referee';
    isLeftFooted?: boolean;
  },
): MatchPlayerActor {
  const { isHome, slotIndex } = options;
  const role = options.role ?? 'player';
  const isReferee = role === 'referee';
  const scale = options.scale ?? MATCH_PLAYER_VISUAL_SCALE;
  const isGoalKeeper = !isReferee && slotIndex === 0;
  const isLeftFooted =
    options.isLeftFooted ??
    (!isReferee && (slotIndex === 1 || slotIndex === 5 || slotIndex === 7 || slotIndex === 10));
  const { heightMult, widthMult } = resolvePhysiqueScale(slotIndex, role);
  const heightScale = scale * heightMult;
  const { geometries: g, materials: m } = pool;

  // Deterministic per-slot appearance variety
  const seed = isReferee ? 13 : slotIndex * 7 + (isHome ? 3 : 11);
  const skinIdx = seed % m.skins.length;
  const skinMat = m.skins[skinIdx];
  const headSkinMat = m.headSkins[skinIdx];
  const hairMat = m.hairs[(isReferee ? 0 : slotIndex * 3 + (isHome ? 1 : 2)) % m.hairs.length];
  const bootMat = m.boots[isReferee ? 0 : (slotIndex + (isHome ? 0 : 1)) % m.boots.length];
  const bootAccentMat = m.bootAccents[isReferee ? 0 : (slotIndex * 5 + (isHome ? 0 : 2)) % m.bootAccents.length];

  const torsoJerseyMat = isReferee
    ? m.refereeJersey
    : isHome
      ? isGoalKeeper
        ? m.homeGk
        : m.homeJersey
      : isGoalKeeper
        ? m.awayGk
        : m.awayJersey;

  const sleeveJerseyMat = isReferee
    ? m.refereeJerseySolid
    : isHome
      ? isGoalKeeper
        ? m.homeGk
        : m.homeJerseySolid
      : isGoalKeeper
        ? m.awayGk
        : m.awayJerseySolid;

  const shortsMat = isReferee
    ? m.refereeShorts
    : isHome
      ? isGoalKeeper
        ? m.homeGkShorts
        : m.homeShorts
      : isGoalKeeper
        ? m.awayGkShorts
        : m.awayShorts;

  const socksMat = isReferee ? m.refereeSocks : isHome ? m.homeSocks : m.awaySocks;
  const sockBandMat = isReferee ? m.refereeSockBand : isHome ? m.homeSockBand : m.awaySockBand;
  const collarMat = isReferee ? m.refereeCollar : isHome ? m.homeCollar : m.awayCollar;
  const handMat = isGoalKeeper ? m.gloves : skinMat;
  const numberMat = (isHome ? m.homeNumbers : m.awayNumbers)[Math.max(0, Math.min(10, slotIndex))];

  const root = new THREE.Group();
  root.name = isReferee ? 'referee_pes6' : `${isHome ? 'home' : 'away'}_pes6_${slotIndex}`;

  // Soft oval shadow on turf
  const shadowMesh = new THREE.Mesh(g.shadow, m.shadow);
  shadowMesh.position.y = 0.04;
  shadowMesh.scale.set(0.92 * widthMult, 1, 1.12 * widthMult);
  root.add(shadowMesh);

  // Tactical possession ring (hidden on referee and non-carriers)
  const possessionRing = new THREE.Mesh(g.possessionRing, m.possessionRing);
  possessionRing.position.y = 0.065;
  possessionRing.visible = false;
  if (!isReferee) {
    root.add(possessionRing);
  }

  // Articulated pelvis root scaled to TV-readable proportion with position physique
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.scale.set(scale * widthMult, heightScale, scale * widthMult);
  pelvis.position.y = BASE_PELVIS_Y * heightScale;
  root.add(pelvis);

  const pelvisShortsMesh = new THREE.Mesh(g.pelvisBlock, shortsMat);
  pelvisShortsMesh.position.y = -0.015;
  pelvisShortsMesh.castShadow = true;
  pelvis.add(pelvisShortsMesh);

  // Upper body torso (10-sided organic chest + tapered shoulder yoke)
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.y = 0.045;
  pelvis.add(torso);

  const chestMesh = new THREE.Mesh(g.chest, torsoJerseyMat);
  chestMesh.position.y = 0.245;
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  const shoulderYokeMesh = new THREE.Mesh(g.shoulderYoke, sleeveJerseyMat);
  shoulderYokeMesh.position.y = 0.44;
  shoulderYokeMesh.castShadow = true;
  torso.add(shoulderYokeMesh);

  const collarMesh = new THREE.Mesh(g.collar, collarMat);
  collarMesh.position.y = 0.505;
  torso.add(collarMesh);

  // Crisp back shirt number (1..11) facing -Z, tilted to match conical torso slope (omitted for referee)
  if (!isReferee) {
    const backNumberMesh = new THREE.Mesh(g.backNumberPlane, numberMat);
    backNumberMesh.position.set(0, 0.275, -0.166);
    backNumberMesh.rotation.set(0.13, Math.PI, 0);
    torso.add(backNumberMesh);
  }

  // Head + neck + 6 deterministic PES 6 hairstyles
  const headGroup = new THREE.Group();
  headGroup.name = 'headGroup';
  headGroup.position.set(0, 0.525, 0);
  torso.add(headGroup);

  const neckMesh = new THREE.Mesh(g.neck, skinMat);
  neckMesh.position.y = 0.035;
  headGroup.add(neckMesh);

  const headMesh = new THREE.Mesh(g.head, headSkinMat);
  headMesh.position.set(0, 0.17, 0.01);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const hairStyle = isReferee ? 1 : (slotIndex + (isHome ? 0 : 2)) % 6;
  if (hairStyle === 0) {
    // 0: Raspado (buzzcut)
    const buzz = new THREE.Mesh(g.hairBuzz, hairMat);
    buzz.position.set(0, 0.176, 0.004);
    headGroup.add(buzz);
  } else if (hairStyle === 1) {
    // 1: Curto classico (rounded cap + smooth curved occipital nape, zero box)
    const cap = new THREE.Mesh(g.hairClassicCap, hairMat);
    cap.position.set(0, 0.182, 0.002);
    headGroup.add(cap);
    const nape = new THREE.Mesh(g.hairClassicNape, hairMat);
    nape.position.set(0, 0.172, 0.005);
    headGroup.add(nape);
  } else if (hairStyle === 2) {
    // 2: Topete / moicano baixo
    const buzz = new THREE.Mesh(g.hairBuzz, hairMat);
    buzz.position.set(0, 0.176, 0.004);
    headGroup.add(buzz);
    const crest = new THREE.Mesh(g.hairMohawkCrest, hairMat);
    crest.position.set(0, 0.285, 0.025);
    headGroup.add(crest);
  } else if (hairStyle === 3) {
    // 3: Medio / nuca arredondada
    const cap = new THREE.Mesh(g.hairClassicCap, hairMat);
    cap.position.set(0, 0.184, 0.002);
    headGroup.add(cap);
    const medNape = new THREE.Mesh(g.hairMediumNape, hairMat);
    medNape.position.set(0, 0.168, -0.002);
    headGroup.add(medNape);
  } else if (hairStyle === 4) {
    // 4: Volumoso / afro
    const afro = new THREE.Mesh(g.hairAfro, hairMat);
    afro.position.set(0, 0.215, -0.004);
    headGroup.add(afro);
  } else {
    // 5: Coque / faixa (headband + bun)
    const cap = new THREE.Mesh(g.hairClassicCap, hairMat);
    cap.position.set(0, 0.182, 0.002);
    headGroup.add(cap);
    const band = new THREE.Mesh(g.hairHeadband, collarMat);
    band.position.set(0, 0.222, 0.008);
    band.rotation.x = -0.14;
    headGroup.add(band);
    const bun = new THREE.Mesh(g.hairBun, hairMat);
    bun.position.set(0, 0.215, -0.125);
    headGroup.add(bun);
  }

  // Arms (left & right shoulder + rounded deltoid + elbow pivots)
  let cardMesh: THREE.Mesh | null = null;
  const buildArm = (side: -1 | 1, name: string) => {
    const armPivot = new THREE.Group();
    armPivot.name = name;
    armPivot.position.set(side * 0.246, 0.435, 0);
    torso.add(armPivot);

    // Rounded deltoid cap closes the shoulder gap at every angle
    const deltoidMesh = new THREE.Mesh(g.deltoid, sleeveJerseyMat);
    deltoidMesh.position.set(-side * 0.012, 0.005, 0);
    deltoidMesh.castShadow = true;
    armPivot.add(deltoidMesh);

    const sleeveMesh = new THREE.Mesh(g.sleeve, sleeveJerseyMat);
    sleeveMesh.position.y = -0.088;
    sleeveMesh.castShadow = true;
    armPivot.add(sleeveMesh);

    if (!isReferee && side === -1 && slotIndex === 2) {
      const armbandMesh = new THREE.Mesh(g.captainArmband, m.captainArmband);
      armbandMesh.name = 'Captain_Armband';
      armbandMesh.position.y = -0.145;
      armPivot.add(armbandMesh);
    }

    const upperArmMesh = new THREE.Mesh(g.upperArm, skinMat);
    upperArmMesh.position.y = -0.215;
    armPivot.add(upperArmMesh);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.27, 0);
    armPivot.add(elbowPivot);

    const forearmMesh = new THREE.Mesh(g.forearm, skinMat);
    forearmMesh.position.y = -0.105;
    forearmMesh.castShadow = true;
    elbowPivot.add(forearmMesh);

    const handMesh = new THREE.Mesh(g.hand, handMat);
    handMesh.position.set(0, -0.235, 0.01);
    elbowPivot.add(handMesh);

    if (isReferee && side === 1) {
      cardMesh = new THREE.Mesh(g.cardPlate, m.yellowCard);
      cardMesh.position.set(0, -0.295, 0.024);
      cardMesh.visible = false;
      elbowPivot.add(cardMesh);
    }

    return { armPivot, elbowPivot };
  };

  const leftArm = buildArm(-1, 'leftArmPivot');
  const rightArm = buildArm(1, 'rightArmPivot');

  // Legs (left & right hip + knee pivots with tapered muscular thighs/calves & chamfered boots)
  const buildLeg = (side: -1 | 1, name: string) => {
    const legPivot = new THREE.Group();
    legPivot.name = name;
    legPivot.position.set(side * 0.095, -0.06, 0);
    pelvis.add(legPivot);

    const thighShortsMesh = new THREE.Mesh(g.thighShorts, shortsMat);
    thighShortsMesh.position.y = -0.115;
    thighShortsMesh.castShadow = true;
    legPivot.add(thighShortsMesh);

    const shortsStripeMesh = new THREE.Mesh(g.shortsStripe, collarMat);
    shortsStripeMesh.position.set(side * 0.083, -0.115, 0);
    legPivot.add(shortsStripeMesh);

    // Discreet shorts number on front right leg reusing cached 1..11 CanvasTexture material (zero extra textures)
    if (!isReferee && side === 1) {
      const shortsNumberMesh = new THREE.Mesh(g.shortsNumberPlane, numberMat);
      shortsNumberMesh.name = 'shortsNumberMesh';
      shortsNumberMesh.position.set(0, -0.155, 0.087);
      shortsNumberMesh.rotation.set(0.08, 0, 0);
      legPivot.add(shortsNumberMesh);
    }

    const thighSkinMesh = new THREE.Mesh(g.thighSkin, skinMat);
    thighSkinMesh.position.y = -0.295;
    legPivot.add(thighSkinMesh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.37, 0);
    legPivot.add(kneePivot);

    const calfSkinMesh = new THREE.Mesh(g.calfSkin, skinMat);
    calfSkinMesh.position.y = -0.045;
    kneePivot.add(calfSkinMesh);

    const sockMesh = new THREE.Mesh(g.sock, socksMat);
    sockMesh.position.y = -0.235;
    sockMesh.castShadow = true;
    kneePivot.add(sockMesh);

    const sockBandMesh = new THREE.Mesh(g.sockBand, sockBandMat);
    sockBandMesh.position.y = -0.105;
    kneePivot.add(sockBandMesh);

    const bootMesh = new THREE.Mesh(g.boot, bootMat);
    bootMesh.position.set(0, -0.43, 0.048);
    bootMesh.castShadow = true;
    kneePivot.add(bootMesh);

    const bootAccentMesh = new THREE.Mesh(g.bootAccent, bootAccentMat);
    bootAccentMesh.position.set(0, -0.422, 0.082);
    kneePivot.add(bootAccentMesh);

    return { legPivot, kneePivot };
  };

  const leftLeg = buildLeg(-1, 'leftLegPivot');
  const rightLeg = buildLeg(1, 'rightLegPivot');

  return {
    root,
    shadowMesh,
    possessionRing,
    pelvis,
    torso,
    headGroup,
    leftArmPivot: leftArm.armPivot,
    rightArmPivot: rightArm.armPivot,
    leftElbowPivot: leftArm.elbowPivot,
    rightElbowPivot: rightArm.elbowPivot,
    leftLegPivot: leftLeg.legPivot,
    rightLegPivot: rightLeg.legPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightKneePivot: rightLeg.kneePivot,
    cardMesh,
    yellowCardMat: isReferee ? m.yellowCard : null,
    redCardMat: isReferee ? m.redCard : null,
    scale,
    heightScale,
    slotIndex,
    isHome,
    isGoalKeeper,
    isLeftFooted,
    role,
    kickBlend: 0,
  };
}

function dampVal(current: number, target: number, lambda: number, dt: number): number {
  const alpha = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * alpha;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Asymmetric soccer stride kinematics for a single leg.
 * In this rig, facing is +Z and limbs hang along -Y:
 * - hipX < 0 swings thigh FORWARD (+Z)
 * - hipX > 0 extends thigh BACKWARD (-Z)
 * - kneeX > 0 flexes shin BACKWARD (-Z), ~0.12 rad at ground contact up to ~1.35 rad in recovery
 */
function computeAsymmetricStrideLeg(
  legPhase: number,
  runFactor: number,
): { hipX: number; kneeX: number } {
  const twoPi = Math.PI * 2;
  const u = ((legPhase % twoPi) + twoPi) % twoPi;
  const s = Math.sin(u);

  const forwardDrive = Math.max(0, s);
  const backwardPush = Math.max(0, -s);

  const maxForwardHip = 0.28 + runFactor * 0.72;
  const maxBackwardHip = 0.22 + runFactor * 0.54;
  const hipX = -(forwardDrive * maxForwardHip - backwardPush * maxBackwardHip);

  const recoveryBend = Math.pow(Math.max(0, Math.sin(u - Math.PI * 0.85)), 1.35);
  const stanceAbsorb =
    Math.pow(Math.max(0, Math.sin(u - Math.PI * 0.3)), 2) * (0.08 + runFactor * 0.12);
  const kneeX = 0.10 + recoveryBend * (0.36 + runFactor * 0.89) + stanceAbsorb;

  return { hipX, kneeX };
}

export function updateMatchPlayerPose(
  actor: MatchPlayerActor,
  input: MatchPlayerPoseInput,
): void {
  const {
    speed,
    phase,
    angularVelocity = 0,
    kickProgress = 0,
    passProgress = 0,
    headerProgress = 0,
    tackleProgress = 0,
    trapProgress = 0,
    gkDiveDir = 0,
    gkDiveProgress = 0,
    celebrateTimer = 0,
    cardType = null,
    cardTimer = 0,
    isGoalKeeper,
    dt,
  } = input;

  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const runFactor = clamp((speed - 0.25) / 8.2, 0, 1);
  const isMoving = speed > 0.32;
  const isCelebrating = celebrateTimer > 0 && !isGoalKeeper && actor.role === 'player';
  const isGkDiving = isGoalKeeper && gkDiveDir !== 0 && gkDiveProgress > 0 && gkDiveProgress < 1;
  const isShowingCard = actor.role === 'referee' && cardTimer > 0 && cardType !== null;
  const mirror = actor.isLeftFooted;

  let targetPelvisX = 0;
  let targetPelvisY = BASE_PELVIS_Y;
  let targetPelvisXRot = 0;
  let targetPelvisYRot = 0;
  let targetPelvisZRot = 0;

  let targetTorsoX = 0.04;
  let targetTorsoY = 0;
  let targetTorsoZ = 0;

  let targetHeadX = 0;
  let targetHeadY = 0;
  let targetHeadZ = 0;

  let targetLeftLegX = 0;
  let targetRightLegX = 0;
  let targetLeftLegZ = 0;
  let targetRightLegZ = 0;
  let targetLeftKneeX = 0.08;
  let targetRightKneeX = 0.08;

  let targetLeftArmX = 0;
  let targetRightArmX = 0;
  let targetLeftArmZ = -0.14;
  let targetRightArmZ = 0.14;
  let targetLeftElbowX = -0.28;
  let targetRightElbowX = -0.28;

  // 1. Base locomotion / stance layer
  if (isMoving) {
    const leftLeg = computeAsymmetricStrideLeg(phase, runFactor);
    const rightLeg = computeAsymmetricStrideLeg(phase + Math.PI, runFactor);

    targetLeftLegX = leftLeg.hipX;
    targetRightLegX = rightLeg.hipX;
    targetLeftKneeX = leftLeg.kneeX;
    targetRightKneeX = rightLeg.kneeX;

    const s = Math.sin(phase);
    targetPelvisYRot = s * (0.06 + runFactor * 0.11);
    targetTorsoY = -s * (0.11 + runFactor * 0.19);

    const armFwd = 0.28 + runFactor * 0.68;
    const armBack = 0.22 + runFactor * 0.56;
    targetLeftArmX = s > 0 ? s * armBack : s * armFwd;
    targetRightArmX = s > 0 ? -s * armFwd : -s * armBack;

    targetLeftElbowX = -(0.65 + runFactor * 0.36 + Math.max(0, -s) * 0.14);
    targetRightElbowX = -(0.65 + runFactor * 0.36 + Math.max(0, s) * 0.14);

    targetLeftArmZ = -(0.14 + runFactor * 0.12);
    targetRightArmZ = 0.14 + runFactor * 0.12;

    const leanForward = 0.08 + runFactor * 0.29;
    const bankZ = clamp(-angularVelocity * (0.045 + runFactor * 0.055), -0.25, 0.25);

    targetTorsoX = leanForward;
    targetPelvisZRot = bankZ + s * 0.032 * runFactor;
    targetTorsoZ = bankZ * 0.35;

    targetHeadX = -leanForward * 0.68;
    targetHeadY = -(targetPelvisYRot + targetTorsoY) * 0.72;
    targetHeadZ = -bankZ * 0.45;

    targetPelvisY = BASE_PELVIS_Y - 0.02 * runFactor + Math.abs(s) * (0.024 + runFactor * 0.058);
  } else if (isGoalKeeper) {
    // Goalkeeper alert crouch: pelvisY = 0.865, kneeX = 0.48 (zero turf clipping)
    const bounce = Math.sin(phase * 1.45);
    const sway = Math.sin(phase * 0.72);
    targetPelvisX = sway * 0.06;
    targetPelvisY = 0.865 + Math.abs(bounce) * 0.024;
    targetTorsoX = 0.22 + bounce * 0.02;
    targetHeadX = -0.17;

    targetLeftLegZ = -0.19;
    targetRightLegZ = 0.19;
    targetLeftLegX = -0.24;
    targetRightLegX = -0.24;
    targetLeftKneeX = 0.48;
    targetRightKneeX = 0.48;

    targetLeftArmZ = -(0.54 + Math.abs(bounce) * 0.05);
    targetRightArmZ = 0.54 + Math.abs(bounce) * 0.05;
    targetLeftArmX = -0.54;
    targetRightArmX = -0.54;
    targetLeftElbowX = -0.62;
    targetRightElbowX = -0.62;
  } else {
    // Natural athletic idle breathing + subtle scanning look
    const breath = Math.sin(phase * 0.55);
    targetPelvisY = BASE_PELVIS_Y + breath * 0.012;
    targetTorsoX = 0.05 + breath * 0.016;
    targetTorsoY = Math.sin(phase * 0.28) * 0.05;
    targetHeadY = -targetTorsoY * 0.45 + Math.sin(phase * 0.42) * 0.06;
    targetLeftLegZ = -0.05;
    targetRightLegZ = 0.05;
    targetLeftArmZ = -(0.13 + breath * 0.016);
    targetRightArmZ = 0.13 + breath * 0.016;
    targetLeftElbowX = -0.32;
    targetRightElbowX = -0.32;
  }

  // 2. Short inside-foot pass overlay (passProgress: 0..1), mirrored for left-footed players
  const hasPass = passProgress > 0 && passProgress < 1 && !isGkDiving;
  if (hasPass) {
    let blend = 1;
    let domLegX = 0;
    let domKneeX = 0.25;
    let domLegZ = 0.14;
    let plantLegX = -0.18;
    let plantKneeX = 0.24;
    let pYRot = 0;
    let tYRot = 0;
    const tX = 0.10;
    let lArmZ = -0.34;
    let rArmZ = 0.24;

    if (passProgress < 0.30) {
      const t = smoothstep(0, 0.30, passProgress);
      blend = t;
      domLegX = lerp(0.05, 0.52, t);
      domKneeX = lerp(0.20, 0.72, t);
      domLegZ = lerp(0.02, 0.18, t);
      pYRot = lerp(0, -0.12, t);
      tYRot = lerp(0, -0.16, t);
    } else if (passProgress < 0.62) {
      const t = smoothstep(0.30, 0.62, passProgress);
      domLegX = lerp(0.52, -0.68, t);
      domKneeX = lerp(0.72, 0.14, t);
      domLegZ = lerp(0.18, 0.12, t);
      plantLegX = lerp(-0.18, 0.18, t);
      plantKneeX = lerp(0.24, 0.14, t);
      pYRot = lerp(-0.12, 0.16, t);
      tYRot = lerp(-0.16, 0.22, t);
    } else {
      blend = 1 - smoothstep(0.62, 1.0, passProgress);
      domLegX = -0.68;
      domKneeX = 0.14;
      domLegZ = 0.12;
      plantLegX = 0.18;
      plantKneeX = 0.14;
      pYRot = 0.16;
      tYRot = 0.22;
    }

    if (mirror) {
      pYRot = -pYRot;
      tYRot = -tYRot;
      const tmp = lArmZ;
      lArmZ = -rArmZ;
      rArmZ = -tmp;
      targetLeftLegX = lerp(targetLeftLegX, domLegX, blend);
      targetLeftKneeX = lerp(targetLeftKneeX, domKneeX, blend);
      targetLeftLegZ = lerp(targetLeftLegZ, -domLegZ, blend);
      targetRightLegX = lerp(targetRightLegX, plantLegX, blend);
      targetRightKneeX = lerp(targetRightKneeX, plantKneeX, blend);
    } else {
      targetRightLegX = lerp(targetRightLegX, domLegX, blend);
      targetRightKneeX = lerp(targetRightKneeX, domKneeX, blend);
      targetRightLegZ = lerp(targetRightLegZ, domLegZ, blend);
      targetLeftLegX = lerp(targetLeftLegX, plantLegX, blend);
      targetLeftKneeX = lerp(targetLeftKneeX, plantKneeX, blend);
    }
    targetPelvisYRot = lerp(targetPelvisYRot, pYRot, blend);
    targetTorsoY = lerp(targetTorsoY, tYRot, blend);
    targetTorsoX = lerp(targetTorsoX, tX, blend);
    targetLeftArmZ = lerp(targetLeftArmZ, lArmZ, blend);
    targetRightArmZ = lerp(targetRightArmZ, rArmZ, blend);
  }

  // 3. Cinematic 3-phase power kick overlay (kickProgress: 0..1), mirrored for left-footed players
  const hasKick = kickProgress > 0 && kickProgress < 1 && !isGkDiving;
  if (hasKick) {
    let blend = 1;
    let domLegX = 0;
    let domKneeX = 0.10;
    let plantLegX = -0.22;
    let plantKneeX = 0.28;
    let pY = BASE_PELVIS_Y - 0.04;
    let pYRot = 0;
    let tX = -0.06;
    let tY = 0;
    let tZ = -0.14;
    let lArmX = -0.62;
    let rArmX = 0.44;
    let lArmZ = -0.58;
    let rArmZ = 0.34;
    let lElbowX = -0.55;
    let rElbowX = -0.65;

    if (kickProgress < 0.32) {
      const t = smoothstep(0, 0.32, kickProgress);
      blend = t;
      domLegX = lerp(0.15, 1.15, t);
      domKneeX = lerp(0.25, 1.45, t);
      plantLegX = lerp(-0.10, -0.28, t);
      plantKneeX = lerp(0.18, 0.30, t);
      pY = lerp(BASE_PELVIS_Y, BASE_PELVIS_Y - 0.045, t);
      pYRot = lerp(0, -0.22, t);
      tX = lerp(0.08, -0.08, t);
      tY = lerp(0, -0.34, t);
      tZ = lerp(0, -0.16, t);
      lArmX = lerp(-0.15, -0.68, t);
      rArmX = lerp(0.15, 0.48, t);
      lArmZ = lerp(-0.22, -0.62, t);
      rArmZ = lerp(0.18, 0.36, t);
    } else if (kickProgress < 0.62) {
      const rawT = clamp((kickProgress - 0.32) / 0.30, 0, 1);
      const t = 1 - Math.pow(1 - rawT, 3);
      domLegX = lerp(1.15, -1.25, t);
      domKneeX = lerp(1.45, 0.08, t);
      plantLegX = lerp(-0.28, 0.28, t);
      plantKneeX = lerp(0.30, 0.16, t);
      pY = lerp(BASE_PELVIS_Y - 0.045, BASE_PELVIS_Y + 0.03, t);
      pYRot = lerp(-0.22, 0.26, t);
      tX = lerp(-0.08, -0.14, t);
      tY = lerp(-0.34, 0.42, t);
      tZ = lerp(-0.16, -0.22, t);
      lArmX = lerp(-0.68, 0.56, t);
      rArmX = lerp(0.48, -0.58, t);
      lArmZ = lerp(-0.62, -0.46, t);
      rArmZ = lerp(0.36, 0.28, t);
      lElbowX = -0.48;
      rElbowX = -0.68;
    } else {
      blend = 1 - smoothstep(0.62, 1.0, kickProgress);
      domLegX = -1.25;
      domKneeX = 0.08;
      plantLegX = 0.28;
      plantKneeX = 0.16;
      pY = BASE_PELVIS_Y + 0.03;
      pYRot = 0.26;
      tX = -0.14;
      tY = 0.42;
      tZ = -0.22;
      lArmX = 0.56;
      rArmX = -0.58;
      lArmZ = -0.46;
      rArmZ = 0.28;
      lElbowX = -0.48;
      rElbowX = -0.68;
    }

    actor.kickBlend = blend;
    if (mirror) {
      pYRot = -pYRot;
      tY = -tY;
      tZ = -tZ;
      const tmpAX = lArmX;
      lArmX = rArmX;
      rArmX = tmpAX;
      const tmpAZ = lArmZ;
      lArmZ = -rArmZ;
      rArmZ = -tmpAZ;
      const tmpEX = lElbowX;
      lElbowX = rElbowX;
      rElbowX = tmpEX;

      targetLeftLegX = lerp(targetLeftLegX, domLegX, blend);
      targetLeftKneeX = lerp(targetLeftKneeX, domKneeX, blend);
      targetRightLegX = lerp(targetRightLegX, plantLegX, blend);
      targetRightKneeX = lerp(targetRightKneeX, plantKneeX, blend);
    } else {
      targetRightLegX = lerp(targetRightLegX, domLegX, blend);
      targetRightKneeX = lerp(targetRightKneeX, domKneeX, blend);
      targetLeftLegX = lerp(targetLeftLegX, plantLegX, blend);
      targetLeftKneeX = lerp(targetLeftKneeX, plantKneeX, blend);
    }
    targetPelvisY = lerp(targetPelvisY, pY, blend);
    targetPelvisYRot = lerp(targetPelvisYRot, pYRot, blend);
    targetTorsoX = lerp(targetTorsoX, tX, blend);
    targetTorsoY = lerp(targetTorsoY, tY, blend);
    targetTorsoZ = lerp(targetTorsoZ, tZ, blend);
    targetHeadX = lerp(targetHeadX, 0.06, blend);
    targetHeadY = lerp(targetHeadY, -(pYRot + tY) * 0.65, blend);
    targetLeftArmX = lerp(targetLeftArmX, lArmX, blend);
    targetRightArmX = lerp(targetRightArmX, rArmX, blend);
    targetLeftArmZ = lerp(targetLeftArmZ, lArmZ, blend);
    targetRightArmZ = lerp(targetRightArmZ, rArmZ, blend);
    targetLeftElbowX = lerp(targetLeftElbowX, lElbowX, blend);
    targetRightElbowX = lerp(targetRightElbowX, rElbowX, blend);
  } else {
    actor.kickBlend = dampVal(actor.kickBlend, 0, 12, safeDt);
  }

  // 4. Goalkeeper lateral dive (gkDiveDir: -1 | 1, gkDiveProgress: 0..1)
  if (isGkDiving) {
    let diveEnv = 0;
    if (gkDiveProgress < 0.22) {
      diveEnv = smoothstep(0, 0.22, gkDiveProgress);
    } else if (gkDiveProgress < 0.66) {
      diveEnv = 1;
    } else {
      diveEnv = 1 - smoothstep(0.66, 1.0, gkDiveProgress);
    }

    const airArc =
      gkDiveProgress < 0.66 ? Math.sin(clamp(gkDiveProgress / 0.66, 0, 1) * Math.PI) : 0;
    targetPelvisZRot = lerp(targetPelvisZRot, gkDiveDir * 1.38, diveEnv);
    targetPelvisX = lerp(targetPelvisX, -gkDiveDir * 0.88, diveEnv);
    targetPelvisY = lerp(targetPelvisY, BASE_PELVIS_Y * 0.44 + airArc * 0.34, diveEnv);
    targetTorsoX = lerp(targetTorsoX, 0.06, diveEnv);
    targetTorsoY = lerp(targetTorsoY, gkDiveDir * 0.22, diveEnv);
    targetHeadX = lerp(targetHeadX, -0.24, diveEnv);

    targetLeftArmX = lerp(targetLeftArmX, -2.78, diveEnv);
    targetRightArmX = lerp(targetRightArmX, -2.78, diveEnv);
    targetLeftArmZ = lerp(targetLeftArmZ, -0.18, diveEnv);
    targetRightArmZ = lerp(targetRightArmZ, 0.18, diveEnv);
    targetLeftElbowX = lerp(targetLeftElbowX, -0.12, diveEnv);
    targetRightElbowX = lerp(targetRightElbowX, -0.12, diveEnv);

    targetLeftLegX = lerp(targetLeftLegX, 0.16, diveEnv);
    targetRightLegX = lerp(targetRightLegX, -0.14, diveEnv);
    targetLeftKneeX = lerp(targetLeftKneeX, 0.22, diveEnv);
    targetRightKneeX = lerp(targetRightKneeX, 0.22, diveEnv);
    targetLeftLegZ = lerp(targetLeftLegZ, -0.12, diveEnv);
    targetRightLegZ = lerp(targetRightLegZ, 0.12, diveEnv);
  }

  // 5. Ball control / reception trap overlay (trapProgress: 0..1), mirrored for left-footed players
  const hasTrap =
    trapProgress > 0 &&
    trapProgress < 1 &&
    !isGkDiving &&
    !hasKick &&
    !(tackleProgress > 0 && tackleProgress < 1) &&
    !(headerProgress > 0 && headerProgress < 1);
  if (hasTrap) {
    let blend = 1;
    if (trapProgress < 0.32) {
      blend = smoothstep(0, 0.32, trapProgress);
    } else if (trapProgress > 0.68) {
      blend = 1 - smoothstep(0.68, 1.0, trapProgress);
    }
    if (mirror) {
      targetLeftLegX = lerp(targetLeftLegX, -0.65, blend);
      targetLeftKneeX = lerp(targetLeftKneeX, 0.75, blend);
      targetLeftLegZ = lerp(targetLeftLegZ, -0.16, blend);
      targetRightLegX = lerp(targetRightLegX, 0.14, blend);
      targetRightKneeX = lerp(targetRightKneeX, 0.28, blend);
    } else {
      targetRightLegX = lerp(targetRightLegX, -0.65, blend);
      targetRightKneeX = lerp(targetRightKneeX, 0.75, blend);
      targetRightLegZ = lerp(targetRightLegZ, 0.16, blend);
      targetLeftLegX = lerp(targetLeftLegX, 0.14, blend);
      targetLeftKneeX = lerp(targetLeftKneeX, 0.28, blend);
    }
    targetPelvisY = lerp(targetPelvisY, BASE_PELVIS_Y - 0.04, blend);
    targetTorsoX = lerp(targetTorsoX, 0.15, blend);
    targetHeadX = lerp(targetHeadX, 0.16, blend);
    targetLeftArmZ = lerp(targetLeftArmZ, -0.44, blend);
    targetRightArmZ = lerp(targetRightArmZ, 0.44, blend);
    targetLeftElbowX = lerp(targetLeftElbowX, -0.52, blend);
    targetRightElbowX = lerp(targetRightElbowX, -0.52, blend);
  }

  // 6. Aerial header jump & strike overlay (headerProgress: 0..1)
  const hasHeader =
    headerProgress > 0 &&
    headerProgress < 1 &&
    !isGkDiving &&
    !(tackleProgress > 0 && tackleProgress < 1);
  if (hasHeader) {
    let blend = 1;
    let tX = 0;
    let hX = 0;
    let lArmZ = -0.78;
    let rArmZ = 0.78;
    let lArmX = 0.28;
    let rArmX = 0.28;
    let lLegX = -0.16;
    let rLegX = -0.16;
    let lKneeX = 0.64;
    let rKneeX = 0.64;

    if (headerProgress < 0.38) {
      const t = smoothstep(0, 0.38, headerProgress);
      blend = smoothstep(0, 0.18, headerProgress);
      tX = lerp(0.06, -0.34, t);
      hX = lerp(0, -0.26, t);
      lArmZ = lerp(-0.22, -0.82, t);
      rArmZ = lerp(0.22, 0.82, t);
      lArmX = lerp(-0.1, 0.38, t);
      rArmX = lerp(-0.1, 0.38, t);
      lKneeX = lerp(0.18, 0.72, t);
      rKneeX = lerp(0.18, 0.72, t);
    } else if (headerProgress < 0.72) {
      const rawT = clamp((headerProgress - 0.38) / 0.34, 0, 1);
      const t = 1 - Math.pow(1 - rawT, 2.4);
      tX = lerp(-0.34, 0.42, t);
      hX = lerp(-0.26, 0.30, t);
      lArmZ = lerp(-0.82, -0.56, t);
      rArmZ = lerp(0.82, 0.56, t);
      lArmX = lerp(0.38, 0.62, t);
      rArmX = lerp(0.38, 0.62, t);
      lLegX = lerp(-0.16, 0.22, t);
      rLegX = lerp(-0.16, 0.14, t);
      lKneeX = lerp(0.72, 0.34, t);
      rKneeX = lerp(0.72, 0.42, t);
    } else {
      blend = 1 - smoothstep(0.72, 1.0, headerProgress);
      tX = 0.24;
      hX = 0.14;
      lArmZ = -0.56;
      rArmZ = 0.56;
      lArmX = 0.42;
      rArmX = 0.42;
      lKneeX = 0.38;
      rKneeX = 0.38;
    }

    targetPelvisY += Math.sin(headerProgress * Math.PI) * 0.65;
    targetTorsoX = lerp(targetTorsoX, tX, blend);
    targetHeadX = lerp(targetHeadX, hX, blend);
    targetLeftArmZ = lerp(targetLeftArmZ, lArmZ, blend);
    targetRightArmZ = lerp(targetRightArmZ, rArmZ, blend);
    targetLeftArmX = lerp(targetLeftArmX, lArmX, blend);
    targetRightArmX = lerp(targetRightArmX, rArmX, blend);
    targetLeftElbowX = lerp(targetLeftElbowX, -0.42, blend);
    targetRightElbowX = lerp(targetRightElbowX, -0.42, blend);
    targetLeftLegX = lerp(targetLeftLegX, lLegX, blend);
    targetRightLegX = lerp(targetRightLegX, rLegX, blend);
    targetLeftKneeX = lerp(targetLeftKneeX, lKneeX, blend);
    targetRightKneeX = lerp(targetRightKneeX, rKneeX, blend);
  }

  // 7. Defensive slide tackle / lunge overlay (tackleProgress: 0..1) — pelvisY = 0.42, leftLegZ = -0.45 (y >= 0)
  const hasTackle = tackleProgress > 0 && tackleProgress < 1 && !isGkDiving;
  if (hasTackle) {
    let blend = 1;
    if (tackleProgress < 0.20) {
      blend = smoothstep(0, 0.20, tackleProgress);
    } else if (tackleProgress > 0.72) {
      blend = 1 - smoothstep(0.72, 1.0, tackleProgress);
    }

    targetPelvisY = lerp(targetPelvisY, 0.42, blend);
    targetPelvisXRot = lerp(targetPelvisXRot, -0.44, blend);
    targetPelvisZRot = lerp(targetPelvisZRot, 0.16, blend);
    targetTorsoX = lerp(targetTorsoX, 0.28, blend);
    targetTorsoY = lerp(targetTorsoY, -0.18, blend);
    targetHeadX = lerp(targetHeadX, 0.22, blend);

    targetRightLegX = lerp(targetRightLegX, -1.25, blend);
    targetRightKneeX = lerp(targetRightKneeX, 0.05, blend);
    targetRightLegZ = lerp(targetRightLegZ, 0.06, blend);

    targetLeftLegX = lerp(targetLeftLegX, -0.18, blend);
    targetLeftKneeX = lerp(targetLeftKneeX, 1.48, blend);
    targetLeftLegZ = lerp(targetLeftLegZ, -0.45, blend);

    targetLeftArmX = lerp(targetLeftArmX, 0.62, blend);
    targetLeftArmZ = lerp(targetLeftArmZ, -0.82, blend);
    targetLeftElbowX = lerp(targetLeftElbowX, -0.18, blend);

    targetRightArmX = lerp(targetRightArmX, -0.42, blend);
    targetRightArmZ = lerp(targetRightArmZ, 0.66, blend);
    targetRightElbowX = lerp(targetRightElbowX, -0.45, blend);
  }

  // 8. Goal celebration overlay (both arms raised high + joyful hops)
  if (isCelebrating && !hasKick && !hasHeader && !hasTackle) {
    const celFade = clamp(celebrateTimer / 0.45, 0, 1);
    const hop = Math.abs(Math.sin(phase * 1.35)) * 0.22 * celFade;
    const armWave = Math.sin(phase * 2.1) * 0.12;

    targetPelvisY += hop;
    targetTorsoX = lerp(targetTorsoX, -0.08, celFade);
    targetHeadX = lerp(targetHeadX, -0.14, celFade);
    targetLeftArmX = lerp(targetLeftArmX, -2.6 + armWave, celFade);
    targetRightArmX = lerp(targetRightArmX, -2.6 - armWave, celFade);
    targetLeftArmZ = lerp(targetLeftArmZ, -0.45, celFade);
    targetRightArmZ = lerp(targetRightArmZ, 0.45, celFade);
    targetLeftElbowX = lerp(targetLeftElbowX, -0.22, celFade);
    targetRightElbowX = lerp(targetRightElbowX, -0.22, celFade);
  }

  // 9. Referee card raise overlay (rightArmX = -2.45 with visible yellow/red card)
  if (actor.role === 'referee' && actor.cardMesh) {
    if (isShowingCard) {
      const cardFade = clamp(cardTimer / 0.25, 0, 1);
      actor.cardMesh.visible = true;
      const nextMat = cardType === 'red' ? actor.redCardMat : actor.yellowCardMat;
      if (nextMat && actor.cardMesh.material !== nextMat) {
        actor.cardMesh.material = nextMat;
      }
      targetRightArmX = lerp(targetRightArmX, -2.45, cardFade);
      targetRightArmZ = lerp(targetRightArmZ, 0.18, cardFade);
      targetRightElbowX = lerp(targetRightElbowX, -0.16, cardFade);
      targetTorsoX = lerp(targetTorsoX, -0.04, cardFade);
      targetHeadX = lerp(targetHeadX, -0.08, cardFade);
    } else if (actor.cardMesh.visible) {
      actor.cardMesh.visible = false;
    }
  }

  const lambda =
    hasKick || hasPass || isGkDiving || hasHeader || hasTackle
      ? 28
      : hasTrap || isShowingCard
        ? 21
        : 15;

  actor.pelvis.position.x = dampVal(
    actor.pelvis.position.x,
    targetPelvisX * actor.scale,
    lambda,
    safeDt,
  );
  actor.pelvis.position.y = dampVal(
    actor.pelvis.position.y,
    targetPelvisY * actor.heightScale,
    lambda,
    safeDt,
  );
  actor.pelvis.rotation.x = dampVal(actor.pelvis.rotation.x, targetPelvisXRot, lambda, safeDt);
  actor.pelvis.rotation.y = dampVal(actor.pelvis.rotation.y, targetPelvisYRot, lambda, safeDt);
  actor.pelvis.rotation.z = dampVal(actor.pelvis.rotation.z, targetPelvisZRot, lambda, safeDt);

  actor.torso.rotation.x = dampVal(actor.torso.rotation.x, targetTorsoX, lambda, safeDt);
  actor.torso.rotation.y = dampVal(actor.torso.rotation.y, targetTorsoY, lambda, safeDt);
  actor.torso.rotation.z = dampVal(actor.torso.rotation.z, targetTorsoZ, lambda, safeDt);

  actor.headGroup.rotation.x = dampVal(actor.headGroup.rotation.x, targetHeadX, lambda, safeDt);
  actor.headGroup.rotation.y = dampVal(actor.headGroup.rotation.y, targetHeadY, lambda, safeDt);
  actor.headGroup.rotation.z = dampVal(actor.headGroup.rotation.z, targetHeadZ, lambda, safeDt);

  actor.leftLegPivot.rotation.x = dampVal(
    actor.leftLegPivot.rotation.x,
    targetLeftLegX,
    lambda,
    safeDt,
  );
  actor.rightLegPivot.rotation.x = dampVal(
    actor.rightLegPivot.rotation.x,
    targetRightLegX,
    lambda,
    safeDt,
  );
  actor.leftLegPivot.rotation.z = dampVal(
    actor.leftLegPivot.rotation.z,
    targetLeftLegZ,
    lambda,
    safeDt,
  );
  actor.rightLegPivot.rotation.z = dampVal(
    actor.rightLegPivot.rotation.z,
    targetRightLegZ,
    lambda,
    safeDt,
  );

  actor.leftKneePivot.rotation.x = dampVal(
    actor.leftKneePivot.rotation.x,
    targetLeftKneeX,
    lambda,
    safeDt,
  );
  actor.rightKneePivot.rotation.x = dampVal(
    actor.rightKneePivot.rotation.x,
    targetRightKneeX,
    lambda,
    safeDt,
  );

  actor.leftArmPivot.rotation.x = dampVal(
    actor.leftArmPivot.rotation.x,
    targetLeftArmX,
    lambda,
    safeDt,
  );
  actor.rightArmPivot.rotation.x = dampVal(
    actor.rightArmPivot.rotation.x,
    targetRightArmX,
    lambda,
    safeDt,
  );
  actor.leftArmPivot.rotation.z = dampVal(
    actor.leftArmPivot.rotation.z,
    targetLeftArmZ,
    lambda,
    safeDt,
  );
  actor.rightArmPivot.rotation.z = dampVal(
    actor.rightArmPivot.rotation.z,
    targetRightArmZ,
    lambda,
    safeDt,
  );

  actor.leftElbowPivot.rotation.x = dampVal(
    actor.leftElbowPivot.rotation.x,
    targetLeftElbowX,
    lambda,
    safeDt,
  );
  actor.rightElbowPivot.rotation.x = dampVal(
    actor.rightElbowPivot.rotation.x,
    targetRightElbowX,
    lambda,
    safeDt,
  );
}

export interface BallCarrierNameplate {
  sprite: THREE.Sprite;
  update: (label: string, accentHex: string) => void;
  setVisible: (visible: boolean) => void;
  setPosition: (x: number, y: number, z: number) => void;
  dispose: () => void;
}

/**
 * Creates a single broadcast-style TV nameplate sprite that floats above ONLY the active
 * ball carrier. Redraws its offscreen CanvasTexture only when label or club color changes.
 */
export function createBallCarrierNameplate(): BallCarrierNameplate {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.name = 'ball_carrier_nameplate';
  sprite.scale.set(6.4, 1.4, 1);
  sprite.renderOrder = 25;
  sprite.visible = false;

  let lastKey = '';

  const drawRoundedRect = (
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) => {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  };

  const update = (label: string, accentHex: string) => {
    const cleanLabel = label.trim().slice(0, 18);
    const key = `${cleanLabel}|${accentHex}`;
    if (key === lastKey) return;
    lastKey = key;

    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.font = '800 22px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const textWidth = Math.min(206, Math.ceil(ctx.measureText(cleanLabel).width));
    const pillW = Math.max(108, Math.min(246, textWidth + 36));
    const pillH = 40;
    const pillX = Math.round((canvas.width - pillW) * 0.5);
    const pillY = 8;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 6);
    ctx.fillStyle = 'rgba(10, 15, 20, 0.84)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.stroke();

    drawRoundedRect(ctx, pillX + 3, pillY + 4, 6, pillH - 8, 3);
    ctx.fillStyle = accentHex || '#4ADE80';
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanLabel, pillX + 18, pillY + pillH * 0.5 + 1, pillW - 26);

    texture.needsUpdate = true;
  };

  const setVisible = (visible: boolean) => {
    sprite.visible = visible;
  };

  const setPosition = (x: number, y: number, z: number) => {
    sprite.position.set(x, y, z);
  };

  const dispose = () => {
    texture.dispose();
    material.dispose();
  };

  return { sprite, update, setVisible, setPosition, dispose };
}
