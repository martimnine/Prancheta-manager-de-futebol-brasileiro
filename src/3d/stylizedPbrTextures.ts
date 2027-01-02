import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type StylizedUvMode = 'cylindrical' | 'box' | 'planar_front';

export type StylizedMaterialKind =
  | 'skin'
  | 'lip'
  | 'hair'
  | 'beard'
  | 'eyebrow'
  | 'eye_sclera'
  | 'eye_iris'
  | 'eye_pupil'
  | 'jersey'
  | 'shorts'
  | 'socks'
  | 'suit'
  | 'shirt'
  | 'tie'
  | 'leather'
  | 'gloves'
  | 'metal';

export interface StylizedPbrMapSet {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  detailMap?: THREE.CanvasTexture;
}

export interface ApplyStylizedPbrOptions {
  repeatX?: number;
  repeatY?: number;
  preserveExistingMap?: boolean;
}

export interface StudioEnvironmentOptions {
  intensity?: number;
  exposure?: number;
}

export interface CharacterLifeControllerOptions {
  blinkEnabled?: boolean;
  headMicroMotion?: boolean;
  seed?: number;
}

export interface CharacterLifeController {
  update(dt: number, elapsed: number): void;
}

const CACHED_FLAG = '__cachedStylizedPbr';

// ---------------------------------------------------------------------------
// 1. Cache guard
// ---------------------------------------------------------------------------

/**
 * Returns true if the texture belongs to the global stylized PBR cache and
 * must NOT be disposed by per-scene cleanup helpers (`disposeObject3D`).
 */
export function isCachedStylizedTexture(tex: THREE.Texture | null | undefined): boolean {
  return Boolean(tex?.userData?.[CACHED_FLAG]);
}

// ---------------------------------------------------------------------------
// 2. Safe procedural UV generation (never overwrites valid existing UVs)
// ---------------------------------------------------------------------------

/**
 * Ensures a BufferGeometry has valid UV coordinates for stylized PBR maps.
 * If a valid `'uv'` attribute already exists (`count > 0`), it is preserved
 * untouched (protecting native face/tattoo/kit UVs).
 */
export function ensureStylizedUVs(
  geometry: THREE.BufferGeometry,
  mode: StylizedUvMode = 'box'
): void {
  const existingUv = geometry.getAttribute('uv');
  if (existingUv && existingUv.count > 0) {
    return;
  }

  const pos = geometry.getAttribute('position');
  if (!pos || pos.count === 0) {
    return;
  }

  if (!geometry.boundingBox) {
    geometry.computeBoundingBox();
  }
  const bbox = geometry.boundingBox;
  if (!bbox) {
    return;
  }

  const minX = bbox.min.x;
  const minY = bbox.min.y;
  const minZ = bbox.min.z;
  const sizeX = Math.max(bbox.max.x - minX, 1e-4);
  const sizeY = Math.max(bbox.max.y - minY, 1e-4);
  const sizeZ = Math.max(bbox.max.z - minZ, 1e-4);
  const centerX = (bbox.min.x + bbox.max.x) * 0.5;
  const centerZ = (bbox.min.z + bbox.max.z) * 0.5;
  const invUniform = 1 / Math.max(sizeX, sizeY, sizeZ, 1e-4);

  const count = pos.count;
  const uvs = new Float32Array(count * 2);

  if (mode === 'cylindrical') {
    const invTwoPi = 1 / (Math.PI * 2);
    const invSizeY = 1 / sizeY;
    for (let i = 0; i < count; i++) {
      const x = pos.getX(i) - centerX;
      const y = pos.getY(i) - minY;
      const z = pos.getZ(i) - centerZ;
      const theta = Math.atan2(x, z);
      uvs[i * 2] = theta * invTwoPi + 0.5;
      uvs[i * 2 + 1] = y * invSizeY;
    }
  } else if (mode === 'planar_front') {
    const invSizeX = 1 / sizeX;
    const invSizeY = 1 / sizeY;
    for (let i = 0; i < count; i++) {
      uvs[i * 2] = (pos.getX(i) - minX) * invSizeX;
      uvs[i * 2 + 1] = (pos.getY(i) - minY) * invSizeY;
    }
  } else {
    // 'box' — lightweight triplanar projection guided by vertex normals
    let normalAttr = geometry.getAttribute('normal');
    if (!normalAttr || normalAttr.count < count) {
      geometry.computeVertexNormals();
      normalAttr = geometry.getAttribute('normal');
    }

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);

      const nx = normalAttr ? Math.abs(normalAttr.getX(i)) : 0;
      const ny = normalAttr ? Math.abs(normalAttr.getY(i)) : 0;
      const nz = normalAttr ? Math.abs(normalAttr.getZ(i)) : 1;

      if (nx >= ny && nx >= nz) {
        uvs[i * 2] = (z - minZ) * invUniform;
        uvs[i * 2 + 1] = (y - minY) * invUniform;
      } else if (ny >= nx && ny >= nz) {
        uvs[i * 2] = (x - minX) * invUniform;
        uvs[i * 2 + 1] = (z - minZ) * invUniform;
      } else {
        uvs[i * 2] = (x - minX) * invUniform;
        uvs[i * 2 + 1] = (y - minY) * invUniform;
      }
    }
  }

  const uvAttr = new THREE.BufferAttribute(uvs, 2);
  uvAttr.needsUpdate = true;
  geometry.setAttribute('uv', uvAttr);
  geometry.userData.__stylizedUvMode = mode;
}

// ---------------------------------------------------------------------------
// Deterministic noise & canvas helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  const n = Math.round(v);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function hash2D(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

/**
 * Tileable 2D value noise with period `period` in [0, 1].
 */
function tileNoise2D(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const ix0 = ((x0 % period) + period) % period;
  const iy0 = ((y0 % period) + period) % period;
  const ix1 = (ix0 + 1) % period;
  const iy1 = (iy0 + 1) % period;

  const n00 = hash2D(ix0, iy0, seed);
  const n10 = hash2D(ix1, iy0, seed);
  const n01 = hash2D(ix0, iy1, seed);
  const n11 = hash2D(ix1, iy1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

/**
 * Tileable 2D Worley (cellular) distance in [0, 1] for leather/pores.
 */
function tileWorley2D(u: number, v: number, cells: number, seed: number): number {
  const x = u * cells;
  const y = v * cells;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let minDistSq = 9;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const gx = (((cx + dx) % cells) + cells) % cells;
      const gy = (((cy + dy) % cells) + cells) % cells;
      const jx = hash2D(gx, gy, seed) * 0.78 + 0.11;
      const jy = hash2D(gx, gy, seed + 7919) * 0.78 + 0.11;
      const px = cx + dx + jx - x;
      const py = cy + dy + jy - y;
      const dSq = px * px + py * py;
      if (dSq < minDistSq) minDistSq = dSq;
    }
  }
  return clamp01(Math.sqrt(minDistSq));
}

function createCanvasSurface(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  imageData: ImageData;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('stylizedPbrTextures: unable to acquire 2D canvas context');
  }
  const imageData = ctx.createImageData(size, size);
  return { canvas, ctx, imageData };
}

function finalizeCachedCanvasTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.userData[CACHED_FLAG] = true;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 3. Global Stylized PBR Texture Caches
// ---------------------------------------------------------------------------

const pbrCache: Partial<Record<
  'skin' | 'dryFit' | 'suit' | 'tie' | 'hair' | 'leather' | 'turf' | 'heroJersey' | 'heroBoot',
  StylizedPbrMapSet
>> = {};

const repeatedTextureCache = new Map<string, THREE.CanvasTexture>();

function getTextureWithRepeat(
  base: THREE.CanvasTexture,
  repeatX?: number,
  repeatY?: number
): THREE.CanvasTexture {
  const rx = repeatX ?? 1;
  const ry = repeatY ?? 1;
  if (Math.abs(rx - 1) < 1e-4 && Math.abs(ry - 1) < 1e-4) {
    return base;
  }

  const key = `${base.uuid}:${rx.toFixed(3)}:${ry.toFixed(3)}`;
  const cached = repeatedTextureCache.get(key);
  if (cached) {
    return cached;
  }

  const cloned = base.clone();
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  cloned.repeat.set(rx, ry);
  cloned.anisotropy = base.anisotropy;
  cloned.colorSpace = base.colorSpace;
  cloned.userData = { [CACHED_FLAG]: true };
  cloned.needsUpdate = true;
  repeatedTextureCache.set(key, cloned);
  return cloned;
}

/**
 * Realistic Low-Poly Skin PBR maps (512×512): ultra-fine micro-pores (zero
 * dirty noise), subtle organic roughness (0.46–0.58, midpoint 0.52) and a
 * warm-neutral detailMap (#FAF4F0–#FFFFFF) that enriches skin without altering
 * the chosen base skin tone.
 */
export function getSkinPbrMaps(): StylizedPbrMapSet {
  if (pbrCache.skin) return pbrCache.skin;

  const size = 512;
  const bump = createCanvasSurface(size);
  const rough = createCanvasSurface(size);
  const detail = createCanvasSurface(size);

  const bData = bump.imageData.data;
  const rData = rough.imageData.data;
  const dData = detail.imageData.data;

  // Precompute a seamless 128×128 ultra-fine pore field tiled 4× across 512×512
  const poreTileSize = 128;
  const poreTile = new Float32Array(poreTileSize * poreTileSize);
  for (let py = 0; py < poreTileSize; py++) {
    const pv = py / poreTileSize;
    for (let px = 0; px < poreTileSize; px++) {
      const pu = px / poreTileSize;
      const cell = tileWorley2D(pu, pv, 26, 97);
      // Soft ultra-fine micro-pore dimple
      const dimple = Math.max(0, 1 - cell * 3.4);
      poreTile[py * poreTileSize + px] = dimple * dimple;
    }
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const py = y & 127;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const nLow = tileNoise2D(u, v, 8, 11);
      const nMid = tileNoise2D(u, v, 24, 29);
      const nFine = tileNoise2D(u, v, 64, 53);
      const poreDimple = poreTile[py * poreTileSize + (x & 127)];

      // Ultra-fine gentle micro-relief (never grainy or pitted)
      const heightVal = clamp01(
        0.54 +
          (nLow - 0.5) * 0.08 +
          (nMid - 0.5) * 0.07 +
          (nFine - 0.5) * 0.05 -
          poreDimple * 0.14
      );
      const bByte = clampByte(heightVal * 255);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      // Roughness 0.46 - 0.58 (midpoint 0.52; calibrated to 0.50 in applyStylizedPbrToMaterial)
      const rVal = 0.46 + clamp01(0.36 * nLow + 0.34 * nMid + 0.30 * poreDimple) * 0.12;
      const rByte = clampByte(rVal * 255);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;

      // Clean warm-neutral micro-detail (#FAF4F0 .. #FFFFFF)
      const shade = clamp01(1 - poreDimple * 0.32 - (1 - nLow) * 0.22);
      dData[idx] = clampByte(250 + shade * 5);
      dData[idx + 1] = clampByte(244 + shade * 11);
      dData[idx + 2] = clampByte(240 + shade * 15);
      dData[idx + 3] = 255;
    }
  }

  bump.ctx.putImageData(bump.imageData, 0, 0);
  rough.ctx.putImageData(rough.imageData, 0, 0);
  detail.ctx.putImageData(detail.imageData, 0, 0);

  pbrCache.skin = {
    bumpMap: finalizeCachedCanvasTexture(bump.canvas, false, 8),
    roughnessMap: finalizeCachedCanvasTexture(rough.canvas, false, 8),
    detailMap: finalizeCachedCanvasTexture(detail.canvas, true, 8),
  };
  return pbrCache.skin;
}

/**
 * Athletic dry-fit jersey PBR maps: breathable hexagonal/mesh micro-weave +
 * roughnessMap (0.56–0.72) + subtle fiber/stitch detailMap.
 */
export function getDryFitPbrMaps(): StylizedPbrMapSet {
  if (pbrCache.dryFit) return pbrCache.dryFit;

  const size = 256;
  const bump = createCanvasSurface(size);
  const rough = createCanvasSurface(size);
  const detail = createCanvasSurface(size);

  const bData = bump.imageData.data;
  const rData = rough.imageData.data;
  const dData = detail.imageData.data;

  const hexCols = 32;
  const hexRows = 32;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rowF = v * hexRows;
    const rowIdx = Math.floor(rowF);
    const fy = rowF - rowIdx - 0.5;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // Offset every other row by 0.5 cell for hexagonal athletic mesh
      const colShift = (rowIdx & 1) * 0.5;
      const colF = u * hexCols + colShift;
      const fx = colF - Math.floor(colF) - 0.5;

      // Hex-like distance from eyelet center
      const ax = Math.abs(fx);
      const ay = Math.abs(fy);
      const hexDist = Math.max(ax * 0.866 + ay * 0.5, ay);
      const eyelet = clamp01((0.36 - hexDist) * 4.5);

      // Fine knit thread + subtle horizontal rib
      const knit = Math.sin(u * Math.PI * 128) * 0.08 + Math.sin(v * Math.PI * 64) * 0.06;
      const grain = (tileNoise2D(u, v, 32, 131) - 0.5) * 0.08;

      const heightVal = clamp01(0.62 - eyelet * 0.42 + knit + grain);
      const bByte = clampByte(heightVal * 255);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      // Roughness 0.56 - 0.72 (mesh valleys more matte, polyester thread bridges slightly sleeker)
      const rVal = 0.56 + clamp01(eyelet * 0.72 + (0.5 - knit) * 0.25 + grain) * 0.16;
      const rByte = clampByte(rVal * 255);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;

      // Subtle fiber/mesh tonal detail (#F2F4F6 .. #FFFFFF)
      const dLum = clamp01(0.955 + (heightVal - 0.5) * 0.09);
      const dByte = clampByte(dLum * 255);
      dData[idx] = dByte;
      dData[idx + 1] = dByte;
      dData[idx + 2] = clampByte(Math.min(255, dByte + 2));
      dData[idx + 3] = 255;
    }
  }

  bump.ctx.putImageData(bump.imageData, 0, 0);
  rough.ctx.putImageData(rough.imageData, 0, 0);
  detail.ctx.putImageData(detail.imageData, 0, 0);

  pbrCache.dryFit = {
    bumpMap: finalizeCachedCanvasTexture(bump.canvas, false),
    roughnessMap: finalizeCachedCanvasTexture(rough.canvas, false),
    detailMap: finalizeCachedCanvasTexture(detail.canvas, true),
  };
  return pbrCache.dryFit;
}

/**
 * Tailored suit wool/twill PBR maps: fine diagonal twill weave for coach,
 * president and reporter blazers/trousers (`roughnessMap` 0.62–0.78).
 */
export function getSuitFabricPbrMaps(): StylizedPbrMapSet {
  if (pbrCache.suit) return pbrCache.suit;

  const size = 256;
  const bump = createCanvasSurface(size);
  const rough = createCanvasSurface(size);
  const detail = createCanvasSurface(size);

  const bData = bump.imageData.data;
  const rData = rough.imageData.data;
  const dData = detail.imageData.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // Classic 2/2 diagonal twill weave
      const diag = Math.sin((u + v) * Math.PI * 96);
      const cross = Math.sin((u - v) * Math.PI * 96) * 0.25;
      const woolSlub = (tileNoise2D(u, v, 24, 211) - 0.5) * 0.22;
      const fineFiber = (tileNoise2D(u, v, 64, 239) - 0.5) * 0.14;

      const heightVal = clamp01(0.5 + diag * 0.24 + cross * 0.12 + woolSlub * 0.3 + fineFiber);
      const bByte = clampByte(heightVal * 255);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      // Roughness 0.62 - 0.78
      const rVal = 0.62 + clamp01(0.5 - diag * 0.26 + woolSlub * 0.45 + fineFiber * 0.3) * 0.16;
      const rByte = clampByte(rVal * 255);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;

      // Subtle neutral weave detail
      const dByte = clampByte((0.955 + (heightVal - 0.5) * 0.085) * 255);
      dData[idx] = dByte;
      dData[idx + 1] = dByte;
      dData[idx + 2] = dByte;
      dData[idx + 3] = 255;
    }
  }

  bump.ctx.putImageData(bump.imageData, 0, 0);
  rough.ctx.putImageData(rough.imageData, 0, 0);
  detail.ctx.putImageData(detail.imageData, 0, 0);

  pbrCache.suit = {
    bumpMap: finalizeCachedCanvasTexture(bump.canvas, false),
    roughnessMap: finalizeCachedCanvasTexture(rough.canvas, false),
    detailMap: finalizeCachedCanvasTexture(detail.canvas, true),
  };
  return pbrCache.suit;
}

/**
 * Satin jacquard tie PBR maps: crisp micro-diamond silk weave
 * (`roughnessMap` 0.30–0.44 + `bumpMap`).
 */
export function getTieJacquardPbrMaps(): StylizedPbrMapSet {
  if (pbrCache.tie) return pbrCache.tie;

  const size = 128;
  const bump = createCanvasSurface(size);
  const rough = createCanvasSurface(size);
  const detail = createCanvasSurface(size);

  const bData = bump.imageData.data;
  const rData = rough.imageData.data;
  const dData = detail.imageData.data;

  const repeats = 16;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const gx = (u * repeats) % 1 - 0.5;
      const gy = (v * repeats) % 1 - 0.5;
      const diamond = 1 - clamp01((Math.abs(gx) + Math.abs(gy)) * 2.2);
      const silkRib = Math.sin((u * 2 + v) * Math.PI * 64) * 0.12;

      const heightVal = clamp01(0.45 + diamond * 0.38 + silkRib);
      const bByte = clampByte(heightVal * 255);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      // Roughness 0.30 - 0.44 (satin highlight on diamond crests)
      const rVal = 0.30 + clamp01(1 - diamond * 0.72 - silkRib * 0.5) * 0.14;
      const rByte = clampByte(rVal * 255);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;

      const dByte = clampByte((0.94 + diamond * 0.06) * 255);
      dData[idx] = dByte;
      dData[idx + 1] = dByte;
      dData[idx + 2] = dByte;
      dData[idx + 3] = 255;
    }
  }

  bump.ctx.putImageData(bump.imageData, 0, 0);
  rough.ctx.putImageData(rough.imageData, 0, 0);
  detail.ctx.putImageData(detail.imageData, 0, 0);

  pbrCache.tie = {
    bumpMap: finalizeCachedCanvasTexture(bump.canvas, false),
    roughnessMap: finalizeCachedCanvasTexture(rough.canvas, false),
    detailMap: finalizeCachedCanvasTexture(detail.canvas, true),
  };
  return pbrCache.tie;
}

/**
 * Realistic Low-Poly hair/beard PBR maps (512×512): 3-layer directional strand
 * relief (broad locks + medium strands + high-frequency micro-strands) and a
 * soft anisotropic studio specular band in `roughnessMap` (0.42–0.64) so hair
 * catches studio light naturally without looking like a matte helmet or plastic.
 */
export function getHairPbrMaps(): StylizedPbrMapSet {
  if (pbrCache.hair) return pbrCache.hair;

  const size = 512;
  const bump = createCanvasSurface(size);
  const rough = createCanvasSurface(size);
  const detail = createCanvasSurface(size);

  const bData = bump.imageData.data;
  const rData = rough.imageData.data;
  const dData = detail.imageData.data;

  for (let y = 0; y < size; y++) {
    const v = y / size; // 0 = crown, 1 = root/fade base
    // Soft anisotropic studio highlight band across upper-mid hair (v ≈ 0.30)
    const bandOffset = (v - 0.30) / 0.17;
    const primaryAnisoBand = Math.exp(-bandOffset * bandOffset);
    // Subtle secondary fill sheen lower down (v ≈ 0.62)
    const band2Offset = (v - 0.62) / 0.16;
    const secondaryAnisoBand = Math.exp(-band2Offset * band2Offset) * 0.42;
    const anisoBand = clamp01(primaryAnisoBand + secondaryAnisoBand);

    // Root/base fade softening near v -> 1
    const baseFade = clamp01((v - 0.78) / 0.22);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // Multi-harmonic organic flow warp along V
      const flowWarp =
        Math.sin(v * Math.PI * 2 + 0.4) * 0.022 +
        Math.sin(v * Math.PI * 6 + 1.3) * 0.008 +
        Math.sin(v * Math.PI * 10 + u * Math.PI * 2) * 0.003;
      const uw = ((u + flowWarp) % 1 + 1) % 1;

      // 3-layer directional strand frequencies (high freq in U, low freq in V)
      const broadLocks = tileNoise2D(uw, v * 0.25, 16, 307);
      const medStrands = tileNoise2D(uw, v * 0.30, 56, 353);
      const microStrands = tileNoise2D(uw, v * 0.45, 144, 401);
      const crispFiber =
        Math.sin(uw * Math.PI * 192 + broadLocks * 5.2 + medStrands * 2.4) * 0.5 + 0.5;

      const strandHeight = clamp01(
        broadLocks * 0.30 +
          medStrands * 0.28 +
          microStrands * 0.24 +
          crispFiber * 0.18
      );

      // Taper strand relief slightly at the faded base
      const heightVal = clamp01(strandHeight * (1 - baseFade * 0.25) + baseFade * 0.12);
      const bByte = clampByte(heightVal * 255);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      // Anisotropic roughnessMap in 0.42–0.64:
      // Lower roughness (0.42) on bright strand crests inside the studio sheen band;
      // Higher roughness (0.64) in lock crevices and tapered root base.
      const crestFactor = clamp01(strandHeight * 0.7 + crispFiber * 0.3);
      const sheenSmooth = anisoBand * (0.45 + crestFactor * 0.55);
      const rVal = clamp01(
        0.64 - sheenSmooth * 0.16 - crestFactor * 0.06 + baseFade * 0.04
      );
      const clampedR = Math.max(0.42, Math.min(0.64, rVal));
      const rByte = clampByte(clampedR * 255);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;

      // Subtle strand albedo modulation (#E4E4EA .. #FFFFFF)
      const rootToTip = 0.86 + (1 - v) * 0.11 - baseFade * 0.06;
      const dLum = clamp01(rootToTip + (strandHeight - 0.5) * 0.14 + sheenSmooth * 0.05);
      const dByte = clampByte(dLum * 255);
      dData[idx] = dByte;
      dData[idx + 1] = dByte;
      dData[idx + 2] = clampByte(Math.min(255, dByte + 2));
      dData[idx + 3] = 255;
    }
  }

  bump.ctx.putImageData(bump.imageData, 0, 0);
  rough.ctx.putImageData(rough.imageData, 0, 0);
  detail.ctx.putImageData(detail.imageData, 0, 0);

  pbrCache.hair = {
    bumpMap: finalizeCachedCanvasTexture(bump.canvas, false, 8),
    roughnessMap: finalizeCachedCanvasTexture(rough.canvas, false, 8),
    detailMap: finalizeCachedCanvasTexture(detail.canvas, true, 8),
  };
  return pbrCache.hair;
}

/**
 * Fine leather / synthetic grain PBR maps for boots, dress shoes and gloves
 * (`roughnessMap` 0.26–0.42 + pebbled `bumpMap`).
 */
export function getLeatherPbrMaps(): StylizedPbrMapSet {
  if (pbrCache.leather) return pbrCache.leather;

  const size = 256;
  const bump = createCanvasSurface(size);
  const rough = createCanvasSurface(size);
  const detail = createCanvasSurface(size);

  const bData = bump.imageData.data;
  const rData = rough.imageData.data;
  const dData = detail.imageData.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const pebble = 1 - tileWorley2D(u, v, 36, 509);
      const microPebble = 1 - tileWorley2D(u, v, 72, 563);
      const crease = tileNoise2D(u, v, 12, 601);

      const heightVal = clamp01(pebble * 0.56 + microPebble * 0.24 + crease * 0.20);
      const bByte = clampByte(heightVal * 255);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      // Roughness 0.26 - 0.42 (polished pebble tops, slightly matte grain valleys)
      const rVal = 0.26 + clamp01(1 - pebble * 0.75 - microPebble * 0.15) * 0.16;
      const rByte = clampByte(rVal * 255);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;

      const dByte = clampByte((0.94 + heightVal * 0.06) * 255);
      dData[idx] = dByte;
      dData[idx + 1] = dByte;
      dData[idx + 2] = dByte;
      dData[idx + 3] = 255;
    }
  }

  bump.ctx.putImageData(bump.imageData, 0, 0);
  rough.ctx.putImageData(rough.imageData, 0, 0);
  detail.ctx.putImageData(detail.imageData, 0, 0);

  pbrCache.leather = {
    bumpMap: finalizeCachedCanvasTexture(bump.canvas, false),
    roughnessMap: finalizeCachedCanvasTexture(rough.canvas, false),
    detailMap: finalizeCachedCanvasTexture(detail.canvas, true),
  };
  return pbrCache.leather;
}

/**
 * Stadium turf PBR maps: mowed pitch stripes + dense micro-grass fibers +
 * `bumpMap` and `roughnessMap` for match highlight and entrance stages.
 */
export function getTurfPbrMaps(): StylizedPbrMapSet {
  if (pbrCache.turf) return pbrCache.turf;

  const size = 256;
  const bump = createCanvasSurface(size);
  const rough = createCanvasSurface(size);
  const detail = createCanvasSurface(size);

  const bData = bump.imageData.data;
  const rData = rough.imageData.data;
  const dData = detail.imageData.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // Alternating mowed pitch stripes (2 stripes per tile with soft edge)
      const stripeWave = Math.sin(u * Math.PI * 4);
      const stripeMask = clamp01(stripeWave * 6 + 0.5);

      const bladeFine = tileNoise2D(u, v, 96, 701);
      const bladeDir = tileNoise2D(u * 0.5, v, 64, 757);
      const patch = tileNoise2D(u, v, 12, 811);

      const heightVal = clamp01(bladeFine * 0.50 + bladeDir * 0.30 + patch * 0.20);
      const bByte = clampByte(heightVal * 255);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      // Roughness 0.70 - 0.90 with directional mowed stripe response under floodlights
      const rVal = 0.70 + clamp01(0.45 * (1 - stripeMask) + 0.35 * (1 - bladeFine) + 0.20 * patch) * 0.20;
      const rByte = clampByte(rVal * 255);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;

      // Mowed stripe + micro-blade tonal detail (neutral-greenish light multiplier)
      const baseMul = 0.89 + stripeMask * 0.075 + (bladeFine - 0.5) * 0.065;
      dData[idx] = clampByte(clamp01(baseMul * 0.98) * 255);
      dData[idx + 1] = clampByte(clamp01(baseMul * 1.01) * 255);
      dData[idx + 2] = clampByte(clamp01(baseMul * 0.96) * 255);
      dData[idx + 3] = 255;
    }
  }

  bump.ctx.putImageData(bump.imageData, 0, 0);
  rough.ctx.putImageData(rough.imageData, 0, 0);
  detail.ctx.putImageData(detail.imageData, 0, 0);

  pbrCache.turf = {
    bumpMap: finalizeCachedCanvasTexture(bump.canvas, false),
    roughnessMap: finalizeCachedCanvasTexture(rough.canvas, false),
    detailMap: finalizeCachedCanvasTexture(detail.canvas, true),
  };
  return pbrCache.turf;
}

// ---------------------------------------------------------------------------
// 4. Studio PBR Material Calibration
// ---------------------------------------------------------------------------

/**
 * Calibrates a `THREE.MeshStandardMaterial` with studio-grade stylized PBR
 * parameters and cached procedural maps for the requested material category.
 *
 * Note on Three.js `roughnessMap`: Three.js computes `roughness * roughnessMap.g`.
 * Because each cached `roughnessMap` already encodes the target physical range
 * (e.g. skin `0.50–0.64`, hair `0.54–0.74`, leather `0.26–0.42`), `mat.roughness`
 * is calibrated to the compensating ratio (<= 1.0) whenever `roughnessMap` is
 * bound so the rendered surface hits the exact target studio roughness rather
 * than double-multiplying into glossy plastic.
 */
export function applyStylizedPbrToMaterial(
  mat: THREE.MeshStandardMaterial,
  kind: StylizedMaterialKind,
  options?: ApplyStylizedPbrOptions
): void {
  const preserveExistingMap = options?.preserveExistingMap ?? true;
  const rx = options?.repeatX;
  const ry = options?.repeatY;

  const bindMaps = (
    maps: StylizedPbrMapSet,
    bumpScale: number,
    useRoughnessMap: boolean,
    useDetailMapWhenEmpty: boolean
  ): void => {
    mat.bumpMap = getTextureWithRepeat(maps.bumpMap, rx, ry);
    mat.bumpScale = bumpScale;

    if (useRoughnessMap) {
      mat.roughnessMap = getTextureWithRepeat(maps.roughnessMap, rx, ry);
    } else {
      mat.roughnessMap = null;
    }

    if (maps.detailMap && ((!mat.map && useDetailMapWhenEmpty) || !preserveExistingMap)) {
      mat.map = getTextureWithRepeat(maps.detailMap, rx, ry);
    }
  };

  switch (kind) {
    case 'skin': {
      const maps = getSkinPbrMaps();
      // Target effective roughness 0.50 (map range 0.46–0.58, midpoint 0.52)
      mat.roughness = 0.50 / 0.52;
      mat.metalness = 0.02;
      mat.envMapIntensity = 0.72;
      bindMaps(maps, 0.006, true, true);
      break;
    }

    case 'lip': {
      mat.roughness = 0.44;
      mat.metalness = 0.02;
      mat.envMapIntensity = 0.72;
      mat.bumpMap = null;
      mat.roughnessMap = null;
      break;
    }

    case 'hair':
    case 'beard':
    case 'eyebrow': {
      const maps = getHairPbrMaps();
      // Target effective roughness 0.52 (anisotropic map range 0.42–0.64, midpoint 0.53)
      mat.roughness = 0.52 / 0.53;
      mat.metalness = 0.06;
      mat.envMapIntensity = 0.88;
      bindMaps(maps, 0.032, true, true);
      break;
    }

    case 'eye_sclera': {
      mat.roughness = 0.16;
      mat.metalness = 0.0;
      mat.envMapIntensity = 1.15;
      mat.bumpMap = null;
      mat.roughnessMap = null;
      break;
    }

    case 'eye_iris': {
      mat.roughness = 0.12;
      mat.metalness = 0.05;
      mat.envMapIntensity = 1.5;
      mat.bumpMap = null;
      mat.roughnessMap = null;
      break;
    }

    case 'eye_pupil': {
      mat.roughness = 0.06;
      mat.metalness = 0.08;
      mat.envMapIntensity = 1.6;
      mat.bumpMap = null;
      mat.roughnessMap = null;
      break;
    }

    case 'jersey':
    case 'shorts':
    case 'socks': {
      const maps = getDryFitPbrMaps();
      // Target effective roughness 0.68 (map range 0.56–0.72, midpoint 0.64)
      mat.roughness = 1.0;
      mat.metalness = 0.04;
      mat.envMapIntensity = 0.62;
      bindMaps(maps, 0.015, true, true);
      break;
    }

    case 'suit': {
      const maps = getSuitFabricPbrMaps();
      // Target effective roughness 0.72 (map range 0.62–0.78, midpoint 0.70)
      mat.roughness = 1.0;
      mat.metalness = 0.05;
      mat.envMapIntensity = 0.58;
      bindMaps(maps, 0.016, true, true);
      break;
    }

    case 'shirt': {
      const maps = getSuitFabricPbrMaps();
      mat.roughness = 0.62;
      mat.metalness = 0.02;
      mat.envMapIntensity = 0.55;
      bindMaps(maps, 0.008, false, false);
      break;
    }

    case 'tie': {
      const maps = getTieJacquardPbrMaps();
      // Target effective roughness 0.36 (map range 0.30–0.44, midpoint 0.37)
      mat.roughness = 0.36 / 0.37;
      mat.metalness = 0.12;
      mat.envMapIntensity = 0.95;
      bindMaps(maps, 0.012, true, false);
      break;
    }

    case 'leather':
    case 'gloves': {
      const maps = getLeatherPbrMaps();
      // Target effective roughness 0.34 (map range 0.26–0.42, midpoint 0.34)
      mat.roughness = 1.0;
      mat.metalness = 0.14;
      mat.envMapIntensity = 1.15;
      bindMaps(maps, 0.014, true, false);
      break;
    }

    case 'metal': {
      mat.roughness = 0.24;
      mat.metalness = 0.88;
      mat.envMapIntensity = 1.35;
      mat.bumpMap = null;
      mat.roughnessMap = null;
      break;
    }
  }

  mat.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// 5. Realistic Facial Color Helpers
// ---------------------------------------------------------------------------

/**
 * Computes a natural, realistic lip tone derived from any skin hex color
 * (from fair to deep dark skin) — subtly darker and warmer, never chalky or
 * artificial lipstick.
 */
export function computeLipColor(skinHex: string): THREE.Color {
  const base = new THREE.Color();
  try {
    base.set(skinHex || '#D8A989');
  } catch {
    base.set('#D8A989');
  }

  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);

  // Pull hue gently toward warm natural rose/terracotta (h ≈ 0.018)
  const targetHue = 0.018;
  let dh = targetHue - hsl.h;
  if (dh > 0.5) dh -= 1;
  if (dh < -0.5) dh += 1;
  const h = (hsl.h + dh * 0.38 + 1) % 1;

  // Keep saturation natural: slightly richer on fair skin, restrained on deep skin
  const lightFactor = clamp01((hsl.l - 0.15) / 0.65);
  const satBoost = 0.03 + lightFactor * 0.07;
  const maxSat = 0.36 + lightFactor * 0.12;
  const s = Math.min(maxSat, Math.max(0.14, hsl.s + satBoost));

  // Darken proportionally without crushing very dark tones or turning chalky
  const darkenFactor = 0.75 + (1 - lightFactor) * 0.06;
  const l = Math.max(0.065, Math.min(0.62, hsl.l * darkenFactor));

  return new THREE.Color().setHSL(h, s, l);
}

/**
 * Computes a natural eyebrow color from any hair hex color, preventing
 * washed-out white eyebrows on blonde/gray hair and pure-void black on dark hair.
 */
export function computeBrowColor(hairHex: string): THREE.Color {
  const base = new THREE.Color();
  try {
    base.set(hairHex || '#2A221E');
  } catch {
    base.set('#2A221E');
  }

  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);

  let l: number;
  if (hsl.l > 0.55) {
    // Blonde / platinum / white / silver hair: noticeably deeper natural brow
    l = Math.min(0.42, hsl.l * 0.54);
  } else if (hsl.l > 0.20) {
    l = hsl.l * 0.72;
  } else {
    l = Math.max(0.055, hsl.l * 0.84);
  }

  // Slightly restrain overly saturated hair dyes on brows
  const s = Math.min(hsl.s * 0.88, 0.55);

  return new THREE.Color().setHSL(hsl.h, s, l);
}

// ---------------------------------------------------------------------------
// 6. Studio IBL Environment Helper
// ---------------------------------------------------------------------------

/**
 * Configures ACES Filmic tone mapping, sRGB output and a neutral studio
 * `RoomEnvironment` IBL on `scene.environment`. Disposes intermediate PMREM
 * resources immediately and returns an idempotent `dispose()` callback for
 * the generated environment render target.
 */
export function applyStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  options?: StudioEnvironmentOptions
): () => void {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options?.exposure ?? 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);

  roomEnv.dispose();
  pmrem.dispose();

  scene.environment = envRT.texture;
  scene.environmentIntensity = options?.intensity ?? 0.55;

  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    if (scene.environment === envRT.texture) {
      scene.environment = null;
    }
    envRT.dispose();
  };
}

// ---------------------------------------------------------------------------
// 7. Procedural Micro-Life Controller (organic blink + optional head micro-motion)
// ---------------------------------------------------------------------------

interface EyelidTrack {
  node: THREE.Object3D;
  baseY: number;
}

interface HeadTrack {
  node: THREE.Object3D;
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
}

function createMulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Attaches lightweight procedural life to a 3D character model:
 * - Organic rapid blink (~0.14s every 3.0–5.4s) on `Eyelids_Geo` (or any node
 *   with `eyelid` in its name) via safe local Y micro-offset (`-0.008`), only
 *   if matching nodes exist.
 * - Optional subtle idle head micro-motion on `Head` / `Head_Rig` / `Neck`
 *   when `headMicroMotion: true`.
 */
export function createCharacterLifeController(
  model: THREE.Object3D,
  options?: CharacterLifeControllerOptions
): CharacterLifeController {
  const blinkEnabled = options?.blinkEnabled ?? true;
  const headMicroMotion = options?.headMicroMotion ?? false;
  const seed = options?.seed ?? 1337;
  const rng = createMulberry32(seed);

  const eyelids: EyelidTrack[] = [];
  let headTrack: HeadTrack | null = null;
  let chestTrack: HeadTrack | null = null;
  let hipsTrack: (HeadTrack & { basePosX: number; basePosY: number }) | null = null;
  let leftArmTrack: HeadTrack | null = null;
  let rightArmTrack: HeadTrack | null = null;

  model.traverse((obj) => {
    const name = obj.name || '';
    if (!name) return;

    if (blinkEnabled && (name === 'Eyelids_Geo' || /eyelid/i.test(name))) {
      eyelids.push({ node: obj, baseY: obj.position.y });
    }

    if (
      headMicroMotion &&
      !headTrack &&
      (name === 'Head' || name === 'Head_Rig' || name === 'Neck')
    ) {
      headTrack = {
        node: obj,
        baseRotX: obj.rotation.x,
        baseRotY: obj.rotation.y,
        baseRotZ: obj.rotation.z,
      };
    }

    if (headMicroMotion && !chestTrack && (name === 'Chest' || name === 'Spine')) {
      chestTrack = {
        node: obj,
        baseRotX: obj.rotation.x,
        baseRotY: obj.rotation.y,
        baseRotZ: obj.rotation.z,
      };
    }

    if (headMicroMotion && !hipsTrack && name === 'Hips') {
      hipsTrack = {
        node: obj,
        baseRotX: obj.rotation.x,
        baseRotY: obj.rotation.y,
        baseRotZ: obj.rotation.z,
        basePosX: obj.position.x,
        basePosY: obj.position.y,
      };
    }

    if (headMicroMotion && !leftArmTrack && name === 'UpperArm_L') {
      leftArmTrack = {
        node: obj,
        baseRotX: obj.rotation.x,
        baseRotY: obj.rotation.y,
        baseRotZ: obj.rotation.z,
      };
    }

    if (headMicroMotion && !rightArmTrack && name === 'UpperArm_R') {
      rightArmTrack = {
        node: obj,
        baseRotX: obj.rotation.x,
        baseRotY: obj.rotation.y,
        baseRotZ: obj.rotation.z,
      };
    }
  });

  const BLINK_DURATION = 0.14;
  const BLINK_DROP_Y = 0.008;
  const nextInterval = () => (rng() < 0.18 ? 0.22 : 2.8 + rng() * 2.6);

  let timeUntilBlink = 1.1 + rng() * 2.4;
  let blinkTimer = -1;
  const phaseA = rng() * Math.PI * 2;
  const phaseB = rng() * Math.PI * 2;
  let glanceTargetYaw = 0;
  let glanceCurrentYaw = 0;
  let glanceTimer = 2.4 + rng() * 3.0;

  return {
    update(dt: number, elapsed: number): void {
      const safeDt = Math.min(Math.max(dt, 0), 0.1);

      if (blinkEnabled && eyelids.length > 0) {
        let blinkAmount = 0;

        if (blinkTimer >= 0) {
          blinkTimer += safeDt;
          if (blinkTimer >= BLINK_DURATION) {
            blinkTimer = -1;
            timeUntilBlink = nextInterval();
            blinkAmount = 0;
          } else {
            // Fast close (0..0.40), brief hold (0.40..0.55), smooth open (0.55..1.0)
            const p = blinkTimer / BLINK_DURATION;
            if (p < 0.4) {
              const t = p / 0.4;
              blinkAmount = t * t * (3 - 2 * t);
            } else if (p < 0.55) {
              blinkAmount = 1;
            } else {
              const t = 1 - (p - 0.55) / 0.45;
              blinkAmount = t * t * (3 - 2 * t);
            }
          }
        } else {
          timeUntilBlink -= safeDt;
          if (timeUntilBlink <= 0) {
            blinkTimer = 0;
          }
        }

        const offsetY = -blinkAmount * BLINK_DROP_Y;
        for (let i = 0; i < eyelids.length; i++) {
          eyelids[i].node.position.y = eyelids[i].baseY + offsetY;
        }
      }

      if (headMicroMotion) {
        // Natural human saccadic glance & return
        glanceTimer -= safeDt;
        if (glanceTimer <= 0) {
          glanceTargetYaw =
            Math.abs(glanceTargetYaw) > 0.01 ? 0 : (rng() - 0.5) * 0.16;
          glanceTimer = Math.abs(glanceTargetYaw) > 0.01 ? 1.3 + rng() * 1.4 : 2.6 + rng() * 3.2;
        }
        glanceCurrentYaw += (glanceTargetYaw - glanceCurrentYaw) * Math.min(1, safeDt * 3.2);

        const breath = Math.sin(elapsed * 1.45 + phaseA);
        const weightShift = Math.sin(elapsed * 0.38 + phaseB);

        if (headTrack) {
          const yaw = glanceCurrentYaw + Math.sin(elapsed * 0.52 + phaseA) * 0.024;
          const pitch = Math.sin(elapsed * 0.42 + phaseB) * 0.016 - breath * 0.008;
          const roll = Math.sin(elapsed * 0.34 + phaseA + 1.1) * 0.012 + weightShift * 0.008;
          headTrack.node.rotation.x = headTrack.baseRotX + pitch;
          headTrack.node.rotation.y = headTrack.baseRotY + yaw;
          headTrack.node.rotation.z = headTrack.baseRotZ + roll;
        }

        if (chestTrack) {
          chestTrack.node.rotation.x = chestTrack.baseRotX + breath * 0.018;
          chestTrack.node.rotation.y = chestTrack.baseRotY + weightShift * 0.022;
          chestTrack.node.rotation.z = chestTrack.baseRotZ - weightShift * 0.012;
        }

        if (hipsTrack) {
          hipsTrack.node.position.x = hipsTrack.basePosX + weightShift * 0.009;
          hipsTrack.node.position.y = hipsTrack.basePosY + breath * 0.003;
          hipsTrack.node.rotation.z = hipsTrack.baseRotZ + weightShift * 0.014;
        }

        if (leftArmTrack) {
          leftArmTrack.node.rotation.z = leftArmTrack.baseRotZ + breath * 0.014;
          leftArmTrack.node.rotation.x = leftArmTrack.baseRotX + weightShift * 0.018;
        }

        if (rightArmTrack) {
          rightArmTrack.node.rotation.z = rightArmTrack.baseRotZ - breath * 0.014;
          rightArmTrack.node.rotation.x = rightArmTrack.baseRotX - weightShift * 0.018;
        }
      }
    },
  };
}

// ---------------------------------------------------------------------------
// 8. Hand-Painted Stylized Hero Textures (El Gato / AAA Stylized Level)
// ---------------------------------------------------------------------------

export type HeroJerseyPattern =
  | 'vertical_stripes'
  | 'horizontal_hoops'
  | 'tricolor_chest'
  | 'diagonal_sash'
  | 'raglan_sleeves'
  | 'solid_trim';

export interface HeroJerseyClubHint {
  id?: string;
  name?: string;
  shortName?: string;
  badgePattern?: string;
}

function normalizeClubToken(value?: string): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseColorSafe(hex: string | undefined, fallback: string): THREE.Color {
  const c = new THREE.Color();
  try {
    c.set(hex && hex.trim() ? hex.trim() : fallback);
  } catch {
    c.set(fallback);
  }
  return c;
}

function colorToCss(c: THREE.Color, alpha = 1): string {
  const r = clampByte(c.r * 255);
  const g = clampByte(c.g * 255);
  const b = clampByte(c.b * 255);
  return alpha >= 0.999 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function shiftColorHsl(
  base: THREE.Color,
  dHue: number,
  dSat: number,
  dLight: number
): THREE.Color {
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  const h = (hsl.h + dHue + 1) % 1;
  const s = clamp01(hsl.s + dSat);
  const l = clamp01(hsl.l + dLight);
  return new THREE.Color().setHSL(h, s, l);
}

/**
 * Resolves the signature jersey pattern for real/fictional clubs or from
 * `badgePattern` metadata.
 */
export function resolveHeroJerseyPattern(
  clubHint?: HeroJerseyClubHint
): HeroJerseyPattern {
  const tokens = [
    normalizeClubToken(clubHint?.id),
    normalizeClubToken(clubHint?.name),
    normalizeClubToken(clubHint?.shortName),
  ].filter(Boolean);

  const combined = ` ${tokens.join(' ')} `;
  const shortTok = normalizeClubToken(clubHint?.shortName);

  // Known club pattern affinities
  if (
    /\b(sao paulo|spfc|tricolor paulista)\b/.test(combined) ||
    shortTok === 'sao' ||
    shortTok === 'spf'
  ) {
    return 'tricolor_chest';
  }

  if (
    /\b(flamengo|sport recife|sport club|vitoria|ec vitoria|celtic|sporting|qpr|queens park)\b/.test(combined) ||
    shortTok === 'fla' ||
    shortTok === 'vit' ||
    shortTok === 'spt'
  ) {
    return 'horizontal_hoops';
  }

  if (
    /\b(vasco|river plate|river|rayo vallecano|ponte preta|peru)\b/.test(combined) ||
    shortTok === 'vas' ||
    shortTok === 'riv'
  ) {
    return 'diagonal_sash';
  }

  if (
    /\b(gremio|atletico mg|atletico mineiro|galo|botafogo|fluminense|bahia|juventude|mirassol|juventus|juve|internazionale|inter de milao|inter milan|ac milan|milan|athletico pr|athletico paranaense|fortaleza|newcastle|barcelona|atletico de madrid|atletico madrid|porto|penarol|argentina|paraguai|paraguay)\b/.test(
      combined
    ) ||
    shortTok === 'gre' ||
    shortTok === 'cam' ||
    shortTok === 'bot' ||
    shortTok === 'flu' ||
    shortTok === 'bah' ||
    shortTok === 'juv' ||
    shortTok === 'mir' ||
    shortTok === 'cap' ||
    shortTok === 'for' ||
    shortTok === 'int' ||
    shortTok === 'mil'
  ) {
    return 'vertical_stripes';
  }

  if (
    /\b(arsenal|ajax|west ham|aston villa|burnley)\b/.test(combined) ||
    shortTok === 'ars' ||
    shortTok === 'aja'
  ) {
    return 'raglan_sleeves';
  }

  // Fallback to explicit badgePattern metadata
  const badge = normalizeClubToken(clubHint?.badgePattern);
  if (badge === 'stripes' || badge === 'vertical' || badge === 'vertical stripes') {
    return 'vertical_stripes';
  }
  if (badge === 'hoops' || badge === 'horizontal' || badge === 'horizontal hoops') {
    return 'horizontal_hoops';
  }
  if (badge === 'sash' || badge === 'diagonal' || badge === 'diagonal sash') {
    return 'diagonal_sash';
  }
  if (badge === 'tricolor' || badge === 'tricolor chest' || badge === 'chest band') {
    return 'tricolor_chest';
  }
  if (badge === 'raglan' || badge === 'raglan sleeves') {
    return 'raglan_sleeves';
  }

  return 'solid_trim';
}

const heroJerseyCache = new Map<string, THREE.CanvasTexture>();
const stylizedIrisCache = new Map<string, THREE.CanvasTexture>();
const coachSuitDetailCache = new Map<string, THREE.CanvasTexture>();
const heroBootAlbedoCache = new Map<string, THREE.CanvasTexture>();
const heroShortsDetailCache = new Map<string, THREE.CanvasTexture>();
const heroSocksDetailCache = new Map<string, THREE.CanvasTexture>();
let cachedStylizedHairDetail: THREE.CanvasTexture | null = null;
let cachedHeroSkinDetail: THREE.CanvasTexture | null = null;
let cachedContactShadowTexture: THREE.CanvasTexture | null = null;

/**
 * Generates a tileable 64×64 breathable athletic micro-mesh canvas with
 * organic polyester fiber variation for stamping over 1024×1024 jerseys.
 */
function createBreathableMicroMeshTile(): HTMLCanvasElement {
  const tileSize = 64;
  const { canvas, ctx, imageData } = createCanvasSurface(tileSize);
  const data = imageData.data;
  const hexCols = 8;
  const hexRows = 8;

  for (let y = 0; y < tileSize; y++) {
    const v = y / tileSize;
    const rowF = v * hexRows;
    const rowIdx = Math.floor(rowF);
    const fy = rowF - rowIdx - 0.5;

    for (let x = 0; x < tileSize; x++) {
      const u = x / tileSize;
      const idx = (y * tileSize + x) * 4;

      const colShift = (rowIdx & 1) * 0.5;
      const colF = u * hexCols + colShift;
      const fx = colF - Math.floor(colF) - 0.5;

      const ax = Math.abs(fx);
      const ay = Math.abs(fy);
      const hexDist = Math.max(ax * 0.866 + ay * 0.5, ay);
      const pore = clamp01((0.33 - hexDist) * 4.2);

      // Organic micro-fiber interlock weave
      const weft = Math.sin(u * Math.PI * 32) * 0.5 + 0.5;
      const warp = Math.sin(v * Math.PI * 32) * 0.5 + 0.5;
      const slub = (tileNoise2D(u, v, 8, 2203) - 0.5) * 0.35;

      // Positive = subtle thread sheen, negative = breathable pore micro-shadow
      const delta = (weft * 0.28 + warp * 0.22 - 0.25 + slub * 0.3) - pore * 0.72;
      if (delta >= 0) {
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = clampByte(delta * 38);
      } else {
        data[idx] = 10;
        data[idx + 1] = 14;
        data[idx + 2] = 24;
        data[idx + 3] = clampByte(-delta * 44);
      }
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

let cachedMicroMeshTile: HTMLCanvasElement | null = null;
function getMicroMeshTile(): HTMLCanvasElement {
  if (!cachedMicroMeshTile) {
    cachedMicroMeshTile = createBreathableMicroMeshTile();
  }
  return cachedMicroMeshTile;
}

/**
 * Generates and caches a 1024×1024 ultra-clean, distortion-free studio jersey
 * albedo texture (`anisotropy = 8`) tailored for cylindrical UV mapping:
 * crisp club pattern + breathable dry-fit micro-mesh + subtle vertical studio
 * shading (zero painted V-neck, folds, or crest distortion across sleeves).
 */
export function getHeroJerseyAlbedoTexture(
  primaryHex: string,
  secondaryHex: string,
  pattern: HeroJerseyPattern,
  clubCode?: string,
  shirtNumber?: number
): THREE.CanvasTexture {
  const normPrimary = (primaryHex || '#1D4ED8').trim().toUpperCase();
  const normSecondary = (secondaryHex || '#FFFFFF').trim().toUpperCase();
  const normCode = (clubCode || '').trim().toUpperCase();
  const normNum =
    typeof shirtNumber === 'number' &&
    Number.isFinite(shirtNumber) &&
    shirtNumber >= 1 &&
    shirtNumber <= 99
      ? Math.round(shirtNumber)
      : null;
  const cacheKey = `clean_v2|${normPrimary}|${normSecondary}|${pattern}`;

  const existing = heroJerseyCache.get(cacheKey);
  if (existing) return existing;

  const size = 1024;
  const s = size / 512;
  const { canvas, ctx } = createCanvasSurface(size);

  const primary = parseColorSafe(normPrimary, '#1D4ED8');
  const secondary = parseColorSafe(normSecondary, '#FFFFFF');
  const primaryHsl = { h: 0, s: 0, l: 0 };
  const secondaryHsl = { h: 0, s: 0, l: 0 };
  primary.getHSL(primaryHsl);
  secondary.getHSL(secondaryHsl);

  const primaryDark = shiftColorHsl(primary, 0.014, 0.05, -0.14);
  const secondaryDark = shiftColorHsl(secondary, 0.01, 0.04, -0.13);

  const thirdAccent =
    primaryHsl.l > 0.72 && secondaryHsl.l < 0.55
      ? new THREE.Color('#14171F')
      : primaryHsl.l < 0.22 && secondaryHsl.l < 0.22
        ? new THREE.Color('#F4F6FA')
        : new THREE.Color('#161922');

  // 1. Clean base studio fill
  ctx.fillStyle = colorToCss(primary);
  ctx.fillRect(0, 0, size, size);

  // 2. Distortion-free cylindrical-safe Club Pattern
  switch (pattern) {
    case 'vertical_stripes': {
      const stripeCount = 8;
      const stripeW = size / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        if (i % 2 === 1) {
          const x = i * stripeW;
          ctx.fillStyle = colorToCss(secondary);
          ctx.fillRect(x, 0, stripeW, size);

          ctx.fillStyle = colorToCss(primaryDark, 0.18);
          ctx.fillRect(x, 0, 2, size);
          ctx.fillRect(x + stripeW - 2, 0, 2, size);
        }
      }
      break;
    }

    case 'horizontal_hoops': {
      const hoopCount = 6;
      const hoopH = size / hoopCount;
      for (let i = 0; i < hoopCount; i++) {
        if (i % 2 === 1) {
          const y = i * hoopH;
          ctx.fillStyle = colorToCss(secondary);
          ctx.fillRect(0, y, size, hoopH);

          ctx.fillStyle = colorToCss(primaryDark, 0.18);
          ctx.fillRect(0, y, size, 2);
          ctx.fillRect(0, y + hoopH - 2, size, 2);
        }
      }
      break;
    }

    case 'tricolor_chest': {
      const bandTop = 160 * s;
      const bandH = 38 * s;
      const gap = 10 * s;

      ctx.fillStyle = colorToCss(secondary);
      ctx.fillRect(0, bandTop, size, bandH);

      ctx.fillStyle = primaryHsl.l > 0.65 ? colorToCss(primary) : '#F8FAFC';
      ctx.fillRect(0, bandTop + bandH, size, gap);

      ctx.fillStyle = colorToCss(thirdAccent);
      ctx.fillRect(0, bandTop + bandH + gap, size, bandH);

      // Clean hem echo trim
      ctx.fillStyle = colorToCss(secondary, 0.92);
      ctx.fillRect(0, size - 16 * s, size, 7 * s);
      ctx.fillStyle = colorToCss(thirdAccent, 0.94);
      ctx.fillRect(0, size - 9 * s, size, 9 * s);
      break;
    }

    case 'diagonal_sash': {
      ctx.save();
      const sashW = 92 * s;
      const drawSash = (offsetX: number) => {
        ctx.beginPath();
        ctx.moveTo(offsetX + 95 * s, -24 * s);
        ctx.lineTo(offsetX + 95 * s + sashW, -24 * s);
        ctx.lineTo(offsetX + 415 * s + sashW, size + 24 * s);
        ctx.lineTo(offsetX + 415 * s, size + 24 * s);
        ctx.closePath();
        ctx.fillStyle = colorToCss(secondary);
        ctx.fill();

        ctx.strokeStyle = colorToCss(secondaryDark, 0.42);
        ctx.lineWidth = 3;
        ctx.stroke();
      };
      drawSash(0);
      drawSash(-size);
      drawSash(size);
      ctx.restore();
      break;
    }

    case 'raglan_sleeves': {
      // Clean horizontal shoulder yoke accent + matching hem trim (wraps seamlessly on cylindrical UVs)
      ctx.fillStyle = colorToCss(secondary, 0.95);
      ctx.fillRect(0, 0, size, 48 * s);
      ctx.fillStyle = colorToCss(primaryDark, 0.25);
      ctx.fillRect(0, 48 * s, size, 3 * s);

      ctx.fillStyle = colorToCss(secondary, 0.95);
      ctx.fillRect(0, size - 14 * s, size, 14 * s);
      break;
    }

    case 'solid_trim':
    default: {
      // Crisp lower hem contrast trim only (zero distorted side panels or chevrons)
      ctx.fillStyle = colorToCss(secondary, 0.95);
      ctx.fillRect(0, size - 14 * s, size, 14 * s);
      break;
    }
  }

  // 3. Breathable dry-fit athletic micro-mesh + fine horizontal knit variation
  ctx.save();
  const meshPattern = ctx.createPattern(getMicroMeshTile(), 'repeat');
  if (meshPattern) {
    ctx.fillStyle = meshPattern;
    ctx.fillRect(0, 0, size, size);
  }
  for (let i = 0; i < 48; i++) {
    const y = (i / 48) * size;
    const h = size / 48;
    const alpha = (hash2D(i, 19, 2401) - 0.5) * 0.028;
    if (alpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(4)})`;
    } else {
      ctx.fillStyle = `rgba(10, 14, 24, ${(-alpha).toFixed(4)})`;
    }
    ctx.fillRect(0, y, size, h);
  }
  ctx.restore();

  // 4. Stylized hand-painted studio lighting gradient + painterly kit folds & seams
  const verticalStudio = ctx.createLinearGradient(0, 0, 0, size);
  verticalStudio.addColorStop(0.0, 'rgba(255, 252, 246, 0.14)');
  verticalStudio.addColorStop(0.28, 'rgba(255, 252, 246, 0.04)');
  verticalStudio.addColorStop(0.68, 'rgba(10, 14, 28, 0.03)');
  verticalStudio.addColorStop(1.0, 'rgba(8, 12, 24, 0.24)');
  ctx.fillStyle = verticalStudio;
  ctx.fillRect(0, 0, size, size);

  // Hand-painted shoulder yoke seam & collar AO
  ctx.save();
  const collarAo = ctx.createLinearGradient(0, 0, 0, size * 0.14);
  collarAo.addColorStop(0, 'rgba(10, 14, 24, 0.26)');
  collarAo.addColorStop(0.55, 'rgba(10, 14, 24, 0.07)');
  collarAo.addColorStop(1, 'rgba(10, 14, 24, 0)');
  ctx.fillStyle = collarAo;
  ctx.fillRect(0, 0, size, size * 0.14);

  // Crisp stitched shoulder/chest yoke line (stylized low-poly apparel seam)
  ctx.strokeStyle = 'rgba(10, 14, 24, 0.16)';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.22);
  ctx.lineTo(size, size * 0.22);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.22 + 2.5 * s);
  ctx.lineTo(size, size * 0.22 + 2.5 * s);
  ctx.stroke();

  // Hand-painted diagonal fabric tension folds (chest & lower waist)
  const drawPaintedFold = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    shadowAlpha: number,
    highlightAlpha: number,
  ) => {
    ctx.strokeStyle = `rgba(8, 12, 24, ${shadowAlpha})`;
    ctx.lineWidth = 10 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 252, 246, ${highlightAlpha})`;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 5 * s);
    ctx.quadraticCurveTo(cx, cy - 5 * s, x1, y1 - 4 * s);
    ctx.stroke();
  };
  drawPaintedFold(size * 0.12, size * 0.42, size * 0.30, size * 0.48, size * 0.46, size * 0.56, 0.08, 0.05);
  drawPaintedFold(size * 0.88, size * 0.44, size * 0.70, size * 0.50, size * 0.54, size * 0.58, 0.08, 0.05);
  drawPaintedFold(size * 0.18, size * 0.74, size * 0.38, size * 0.78, size * 0.58, size * 0.75, 0.10, 0.05);
  drawPaintedFold(size * 0.45, size * 0.82, size * 0.65, size * 0.86, size * 0.86, size * 0.80, 0.09, 0.04);
  ctx.restore();

  // 5. Subtle uniform ribbed hem band along bottom edge
  ctx.save();
  const hemBandH = 14 * s;
  const hemY = size - hemBandH;
  ctx.fillStyle = 'rgba(10, 14, 24, 0.08)';
  ctx.fillRect(0, hemY, size, 2);
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(x, hemY + 2, 2, hemBandH - 2);
    ctx.fillStyle = 'rgba(10, 14, 24, 0.08)';
    ctx.fillRect(x + 3, hemY + 2, 2, hemBandH - 2);
  }
  ctx.restore();

  // Official crest & numbering are rendered via crisp bone-attached 3D decals
  // (`attachHeroShirtNumberDecals`) with zero cylindrical UV distortion.
  void normCode;
  void normNum;

  const tex = finalizeCachedCanvasTexture(canvas, true, 8);
  heroJerseyCache.set(cacheKey, tex);
  return tex;
}

/**
 * Generates and caches 512×512 PBR maps (`bumpMap` + `roughnessMap`) aligned
 * with `getHeroJerseyAlbedoTexture`:
 * - `bumpMap`: breathable athletic micro-weave + raised twin-needle seams +
 *   ribbed V-neck collar & hem + embossed left-chest crest + woven hem tag.
 * - `roughnessMap`: matte sports fabric (0.68–0.78) with satin sheen (0.35)
 *   on the embroidered crest, chest accent, and hem authenticity tag.
 */
export function getHeroJerseyRoughnessAndBumpMaps(): StylizedPbrMapSet {
  if (pbrCache.heroJersey) return pbrCache.heroJersey;

  const size = 512;
  const bump = createCanvasSurface(size);
  const rough = createCanvasSurface(size);
  const bData = bump.imageData.data;
  const rData = rough.imageData.data;

  const hexCols = 64;
  const hexRows = 64;

  // 1. Base breathable micro-weave bump + matte athletic fabric roughness (0.68–0.78)
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rowF = v * hexRows;
    const rowIdx = Math.floor(rowF);
    const fy = rowF - rowIdx - 0.5;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const colShift = (rowIdx & 1) * 0.5;
      const colF = u * hexCols + colShift;
      const fx = colF - Math.floor(colF) - 0.5;

      const ax = Math.abs(fx);
      const ay = Math.abs(fy);
      const hexDist = Math.max(ax * 0.866 + ay * 0.5, ay);
      const eyelet = clamp01((0.35 - hexDist) * 4.5);

      const fiber = (tileNoise2D(u, v, 48, 2609) - 0.5) * 0.12;
      const knit = Math.sin(u * Math.PI * 192) * 0.05 + Math.sin(v * Math.PI * 96) * 0.04;

      const heightVal = clamp01(0.54 - eyelet * 0.28 + knit + fiber);
      const bByte = clampByte(heightVal * 255);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      // Matte athletic jersey roughness 0.68 - 0.78
      const rVal = 0.68 + clamp01(eyelet * 0.65 + (0.5 - knit) * 0.25 + fiber) * 0.10;
      const rByte = clampByte(rVal * 255);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;
    }
  }

  bump.ctx.putImageData(bump.imageData, 0, 0);
  rough.ctx.putImageData(rough.imageData, 0, 0);

  // Subtle uniform ribbed hem relief along bottom edge (zero distorted collar/seam/crest UV marks)
  const bCtx = bump.ctx;
  bCtx.save();
  for (let x = 0; x < size; x += 3) {
    bCtx.fillStyle = 'rgb(180, 180, 180)';
    bCtx.fillRect(x, size - 14, 1.5, 14);
    bCtx.fillStyle = 'rgb(104, 104, 104)';
    bCtx.fillRect(x + 1.5, size - 14, 1.5, 14);
  }
  bCtx.restore();

  pbrCache.heroJersey = {
    bumpMap: finalizeCachedCanvasTexture(bump.canvas, false, 8),
    roughnessMap: finalizeCachedCanvasTexture(rough.canvas, false, 8),
  };
  return pbrCache.heroJersey;
}

/**
 * Alias for `getHeroJerseyRoughnessAndBumpMaps()` returning the cached 512×512
 * hero jersey `bumpMap` and `roughnessMap`.
 */
export function getHeroJerseyPbrMaps(): StylizedPbrMapSet {
  return getHeroJerseyRoughnessAndBumpMaps();
}

/**
 * Generates and caches a 128×128 vibrant hand-painted iris texture with dark
 * limbal ring, luminous radial iris fibers, deep pupil, and dual studio
 * catchlights for close-up character life.
 */
export function getStylizedIrisTexture(irisHex?: string): THREE.CanvasTexture {
  const normHex = (irisHex && irisHex.trim() ? irisHex.trim() : '#5A3E28').toUpperCase();
  const existing = stylizedIrisCache.get(normHex);
  if (existing) return existing;

  const size = 128;
  const { canvas, ctx } = createCanvasSurface(size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.46;

  const base = parseColorSafe(normHex, '#5A3E28');
  const limbal = shiftColorHsl(base, 0.02, 0.05, -0.28);
  const brightFiber = shiftColorHsl(base, -0.025, 0.16, 0.22);
  const warmBounce = shiftColorHsl(base, -0.04, 0.22, 0.30);
  const deepFiber = shiftColorHsl(base, 0.015, 0.08, -0.14);

  // Soft sclera backdrop around outer margin
  ctx.fillStyle = '#EAE6E1';
  ctx.fillRect(0, 0, size, size);

  // 1. Base iris disc with radial depth
  const irisGrad = ctx.createRadialGradient(cx, cy, outerR * 0.28, cx, cy, outerR);
  irisGrad.addColorStop(0, colorToCss(deepFiber));
  irisGrad.addColorStop(0.52, colorToCss(base));
  irisGrad.addColorStop(0.80, colorToCss(limbal));
  irisGrad.addColorStop(1, colorToCss(shiftColorHsl(limbal, 0, 0, -0.12)));

  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  // Clip inside iris for fibers & lighting
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 0.96, 0, Math.PI * 2);
  ctx.clip();

  // 2. Luminous lower bounce crescent (classic stylized Pixar / El Gato glow)
  const lowerGlow = ctx.createRadialGradient(cx, cy + outerR * 0.42, 4, cx, cy + outerR * 0.38, outerR * 0.72);
  lowerGlow.addColorStop(0, colorToCss(warmBounce, 0.85));
  lowerGlow.addColorStop(0.6, colorToCss(brightFiber, 0.35));
  lowerGlow.addColorStop(1, colorToCss(brightFiber, 0));
  ctx.fillStyle = lowerGlow;
  ctx.fillRect(0, 0, size, size);

  // 3. Radial hand-painted iris stroma fibers
  const fiberCount = 56;
  for (let i = 0; i < fiberCount; i++) {
    const angle = (i / fiberCount) * Math.PI * 2;
    const jitter = (hash2D(i, 7, 913) - 0.5) * 0.08;
    const a = angle + jitter;
    const r0 = outerR * (0.34 + hash2D(i, 13, 913) * 0.12);
    const r1 = outerR * (0.76 + hash2D(i, 29, 913) * 0.16);

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    const isBright = i % 2 === 0;
    ctx.strokeStyle = isBright
      ? colorToCss(brightFiber, 0.42)
      : colorToCss(deepFiber, 0.38);
    ctx.lineWidth = isBright ? 1.6 : 1.3;
    ctx.stroke();
  }

  // Subtle warm collarette ring around pupil
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 0.44, 0, Math.PI * 2);
  ctx.strokeStyle = colorToCss(warmBounce, 0.48);
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Upper eyelid cast shadow across top of iris for depth
  const lidShadow = ctx.createLinearGradient(0, cy - outerR, 0, cy + outerR * 0.1);
  lidShadow.addColorStop(0, 'rgba(10, 12, 22, 0.52)');
  lidShadow.addColorStop(0.55, 'rgba(10, 12, 22, 0.14)');
  lidShadow.addColorStop(1, 'rgba(10, 12, 22, 0)');
  ctx.fillStyle = lidShadow;
  ctx.fillRect(0, 0, size, size);

  // 4. Crisp outer limbal ring
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 0.92, 0, Math.PI * 2);
  ctx.strokeStyle = colorToCss(shiftColorHsl(limbal, 0, 0.04, -0.14), 0.78);
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.restore();

  // 5. Deep central pupil
  const pupilR = outerR * 0.36;
  const pupilGrad = ctx.createRadialGradient(cx, cy, pupilR * 0.4, cx, cy, pupilR * 1.15);
  pupilGrad.addColorStop(0, '#07080C');
  pupilGrad.addColorStop(0.82, '#0B0D14');
  pupilGrad.addColorStop(1, 'rgba(11, 13, 20, 0)');
  ctx.beginPath();
  ctx.arc(cx, cy, pupilR * 1.15, 0, Math.PI * 2);
  ctx.fillStyle = pupilGrad;
  ctx.fill();

  // 6. Dual studio catchlights (upper-right key + lower-left micro-fill)
  ctx.save();
  // Primary catchlight (upper right)
  ctx.translate(cx + outerR * 0.32, cy - outerR * 0.30);
  ctx.rotate(-0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.2, 6.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();
  ctx.restore();

  // Secondary micro-catchlight (lower left)
  ctx.beginPath();
  ctx.arc(cx - outerR * 0.28, cy + outerR * 0.29, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.fill();

  const tex = finalizeCachedCanvasTexture(canvas, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  stylizedIrisCache.set(normHex, tex);
  return tex;
}

/**
 * Generates and caches a 512×512 realistic low-poly hair detail map
 * (`anisotropy = 8`) with hundreds of layered directional strands in 3
 * thickness tiers (broad locks + medium strands + bright high-frequency
 * micro-strands), a natural root-to-tip gradient with soft fade at the base,
 * and an anisotropic studio crown sheen — designed to multiply cleanly with
 * any `mat.color`.
 */
export function getStylizedHairDetailTexture(): THREE.CanvasTexture {
  if (cachedStylizedHairDetail) return cachedStylizedHairDetail;

  const size = 512;
  const { canvas, ctx, imageData } = createCanvasSurface(size);
  const data = imageData.data;

  // 1. Base procedural multi-scale directional strand field + root-to-tip gradient & base fade
  for (let y = 0; y < size; y++) {
    const v = y / size; // 0 = top/crown, 1 = bottom/root fade
    // Soft fade near the lower hairline/nape (v > 0.78)
    const baseFade = clamp01((v - 0.78) / 0.22);
    const smoothFade = baseFade * baseFade * (3 - 2 * baseFade);
    // Natural root-to-tip luminosity gradient
    const rootToTip = 0.80 + (1 - v) * 0.16 - smoothFade * 0.10;

    // Anisotropic studio highlight band around upper-mid crown (v ≈ 0.29)
    const sheenDist = (v - 0.29) / 0.13;
    const crownSheen = Math.exp(-sheenDist * sheenDist) * 0.085;
    // Secondary softer fill sheen (v ≈ 0.61)
    const sheen2Dist = (v - 0.61) / 0.14;
    const secondarySheen = Math.exp(-sheen2Dist * sheen2Dist) * 0.032;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const wave =
        Math.sin(v * Math.PI * 2 + 0.35) * 0.022 +
        Math.sin(v * Math.PI * 6 + 0.9) * 0.008;
      const uw = ((u + wave) % 1 + 1) % 1;

      const lockCluster = tileNoise2D(uw, v * 0.25, 16, 1201);
      const midStrands = tileNoise2D(uw, v * 0.35, 52, 1259);
      const fineStrands = tileNoise2D(uw, v * 0.50, 128, 1307);

      const strandVal = lockCluster * 0.40 + midStrands * 0.34 + fineStrands * 0.26;
      const fadeSoften = 1 - smoothFade * 0.35;
      const lum = clamp01(
        rootToTip +
          (strandVal - 0.5) * 0.18 * fadeSoften +
          (crownSheen + secondarySheen) * (0.55 + strandVal * 0.45)
      );

      const byte = clampByte(lum * 255);
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = clampByte(Math.min(255, byte + 2));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  // Helper to draw a wrapping sinusoidal hair strand across seamless U
  const drawWrappingStrand = (
    xStart: number,
    yStart: number,
    yEnd: number,
    swayA: number,
    swayB: number,
    strokeStyle: string,
    lineWidth: number
  ) => {
    const drawAt = (ox: number) => {
      const x = xStart + ox;
      const spanY = yEnd - yStart;
      ctx.beginPath();
      ctx.moveTo(x, yStart);
      ctx.bezierCurveTo(
        x + swayA,
        yStart + spanY * 0.33,
        x + swayB,
        yStart + spanY * 0.67,
        x,
        yEnd
      );
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    };
    drawAt(0);
    if (xStart < 36) drawAt(size);
    if (xStart > size - 36) drawAt(-size);
  };

  ctx.save();
  ctx.lineCap = 'round';

  // 2. Layer 1: Broad hand-painted stylized lock clusters (crisp crevices + sculpted lock highlights)
  const broadCount = 22;
  const broadStep = size / broadCount;
  for (let i = 0; i < broadCount; i++) {
    const xBase = i * broadStep + broadStep * 0.5;
    const swayA = (hash2D(i, 3, 1409) - 0.5) * 24;
    const swayB = -swayA * 0.72 + (hash2D(i, 9, 1409) - 0.5) * 10;

    drawWrappingStrand(
      xBase - broadStep * 0.44,
      0,
      size * 0.96,
      swayA,
      swayB,
      'rgba(10, 12, 20, 0.24)',
      7.2
    );
    drawWrappingStrand(
      xBase,
      0,
      size * 0.93,
      swayA,
      swayB,
      'rgba(255, 255, 255, 0.14)',
      5.6
    );
  }

  // 3. Layer 2: Hundreds of medium directional hair strands (180 strands)
  const medCount = 180;
  for (let i = 0; i < medCount; i++) {
    const xBase = hash2D(i, 1, 1511) * size;
    const y0 = hash2D(i, 2, 1511) * size * 0.12;
    const y1 = size * (0.76 + hash2D(i, 3, 1511) * 0.24);
    const swayA = (hash2D(i, 4, 1511) - 0.5) * 18;
    const swayB = -swayA * 0.65 + (hash2D(i, 5, 1511) - 0.5) * 10;
    const isDark = i % 3 === 0;
    const alpha = isDark
      ? 0.08 + hash2D(i, 6, 1511) * 0.08
      : 0.06 + hash2D(i, 6, 1511) * 0.08;
    const lw = 1.4 + hash2D(i, 7, 1511) * 1.4;

    drawWrappingStrand(
      xBase,
      y0,
      y1,
      swayA,
      swayB,
      isDark
        ? `rgba(14, 16, 24, ${alpha.toFixed(3)})`
        : `rgba(255, 255, 255, ${alpha.toFixed(3)})`,
      lw
    );
  }

  // 4. Layer 3: High-frequency bright micro-strands (260 crisp fine specular strands)
  const fineCount = 260;
  for (let i = 0; i < fineCount; i++) {
    const xBase = hash2D(i, 11, 1579) * size;
    const y0 = hash2D(i, 12, 1579) * size * 0.22;
    const y1 = y0 + size * (0.35 + hash2D(i, 13, 1579) * 0.52);
    const swayA = (hash2D(i, 14, 1579) - 0.5) * 14;
    const swayB = -swayA * 0.7;
    const isHighlight = hash2D(i, 15, 1579) > 0.35;
    const alpha = isHighlight
      ? 0.09 + hash2D(i, 16, 1579) * 0.13
      : 0.07 + hash2D(i, 16, 1579) * 0.08;

    drawWrappingStrand(
      xBase,
      y0,
      Math.min(size, y1),
      swayA,
      swayB,
      isHighlight
        ? `rgba(255, 253, 250, ${alpha.toFixed(3)})`
        : `rgba(16, 18, 26, ${alpha.toFixed(3)})`,
      0.65 + hash2D(i, 17, 1579) * 0.55
    );
  }

  // 5. Soft fade-out gradient along bottom hairline/nape so base blends naturally
  const fadeGrad = ctx.createLinearGradient(0, size * 0.78, 0, size);
  fadeGrad.addColorStop(0, 'rgba(20, 22, 30, 0)');
  fadeGrad.addColorStop(0.65, 'rgba(20, 22, 30, 0.14)');
  fadeGrad.addColorStop(1, 'rgba(16, 18, 26, 0.32)');
  ctx.fillStyle = fadeGrad;
  ctx.fillRect(0, size * 0.78, size, size * 0.22);
  ctx.restore();

  cachedStylizedHairDetail = finalizeCachedCanvasTexture(canvas, true, 8);
  return cachedStylizedHairDetail;
}

/**
 * Generates and caches a 512×512 realistic low-poly skin detail map
 * (`anisotropy = 8`) for multiplication with `mat.color`: ultra-fine clean
 * micro-pores (zero dirty noise), natural dermal temperature variation (warm
 * lively central face zone — nose, cheeks, brow — with soft warm shadows in
 * eye cavities, temples, jawline and neck; zero chalky/plaster appearance).
 */
export function getHeroSkinDetailTexture(): THREE.CanvasTexture {
  if (cachedHeroSkinDetail) return cachedHeroSkinDetail;

  const size = 512;
  const { canvas, ctx, imageData } = createCanvasSurface(size);
  const data = imageData.data;

  // Precompute a clean 128×128 ultra-fine pore field tiled 4× across 512×512
  const poreTileSize = 128;
  const poreTile = new Float32Array(poreTileSize * poreTileSize);
  for (let py = 0; py < poreTileSize; py++) {
    const pv = py / poreTileSize;
    for (let px = 0; px < poreTileSize; px++) {
      const pu = px / poreTileSize;
      const cell = tileWorley2D(pu, pv, 28, 1699);
      const d = Math.max(0, 1 - cell * 3.5);
      poreTile[py * poreTileSize + px] = d * d;
    }
  }

  // 1. Warm-neutral base gradient + subtle clean micro-pore & dermal tone variation
  for (let y = 0; y < size; y++) {
    const v = y / size; // 0 = top/forehead, 1 = bottom/neck
    const t = clamp01((v - 0.10) / 0.90);
    const smoothT = t * t * (3 - 2 * t);

    // Subtle warm progression from #FFF9F5 (forehead) to #EDDFD6 (lower jaw/neck)
    const baseR = 255 + (237 - 255) * smoothT;
    const baseG = 249 + (223 - 249) * smoothT;
    const baseB = 245 + (214 - 245) * smoothT;
    const py = y & 127;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const organicLow = tileNoise2D(u, v, 8, 1601) - 0.5;
      const organicFine = tileNoise2D(u, v, 32, 1657) - 0.5;
      const pore = poreTile[py * poreTileSize + (x & 127)];

      // Ultra-clean skin variation (never noisy or muddy)
      const delta = organicLow * 3.8 + organicFine * 2.0 - pore * 2.8;

      data[idx] = clampByte(baseR + delta);
      data[idx + 1] = clampByte(baseG + delta * 0.92);
      data[idx + 2] = clampByte(baseB + delta * 0.85);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  // 2. Natural dermal temperature zones (warm lively central face, never gray/chalky)
  // Soft warm forehead/brow highlight
  const foreheadGlow = ctx.createRadialGradient(
    size * 0.5,
    size * 0.23,
    18,
    size * 0.5,
    size * 0.27,
    size * 0.40
  );
  foreheadGlow.addColorStop(0, 'rgba(255, 250, 244, 0.24)');
  foreheadGlow.addColorStop(0.6, 'rgba(255, 247, 240, 0.08)');
  foreheadGlow.addColorStop(1, 'rgba(255, 247, 240, 0)');
  ctx.fillStyle = foreheadGlow;
  ctx.fillRect(0, 0, size, size);

  // Central nose bridge & mid-face subtle lively warmth
  const centerWarmth = ctx.createRadialGradient(
    size * 0.5,
    size * 0.48,
    10,
    size * 0.5,
    size * 0.48,
    size * 0.24
  );
  centerWarmth.addColorStop(0, 'rgba(255, 224, 210, 0.22)');
  centerWarmth.addColorStop(0.65, 'rgba(255, 228, 216, 0.08)');
  centerWarmth.addColorStop(1, 'rgba(255, 228, 216, 0)');
  ctx.fillStyle = centerWarmth;
  ctx.fillRect(0, 0, size, size);

  // Natural warm cheek vitality (left & right)
  const drawCheekWarmth = (cx: number, cy: number) => {
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 92);
    g.addColorStop(0, 'rgba(255, 218, 204, 0.22)');
    g.addColorStop(0.6, 'rgba(255, 224, 212, 0.08)');
    g.addColorStop(1, 'rgba(255, 224, 212, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 96, cy - 96, 192, 192);
  };
  drawCheekWarmth(size * 0.34, size * 0.49);
  drawCheekWarmth(size * 0.66, size * 0.49);

  // Soft warm orbital/temple cavity shadows (subsurface-friendly warm umber, never gray)
  const drawSoftCavity = (cx: number, cy: number, rx: number) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    g.addColorStop(0, 'rgba(186, 134, 112, 0.11)');
    g.addColorStop(1, 'rgba(186, 134, 112, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - rx, cy - rx, rx * 2, rx * 2);
  };
  drawSoftCavity(size * 0.38, size * 0.37, 46);
  drawSoftCavity(size * 0.62, size * 0.37, 46);
  drawSoftCavity(size * 0.16, size * 0.44, 64);
  drawSoftCavity(size * 0.84, size * 0.44, 64);

  // Warm chin/jawline & neck AO
  const neckAo = ctx.createLinearGradient(0, size * 0.72, 0, size);
  neckAo.addColorStop(0, 'rgba(182, 130, 108, 0)');
  neckAo.addColorStop(0.6, 'rgba(174, 122, 102, 0.09)');
  neckAo.addColorStop(1, 'rgba(164, 114, 94, 0.18)');
  ctx.fillStyle = neckAo;
  ctx.fillRect(0, size * 0.72, size, size * 0.28);

  cachedHeroSkinDetail = finalizeCachedCanvasTexture(canvas, true, 8);
  return cachedHeroSkinDetail;
}

let cachedHandPaintedHeroFace: THREE.CanvasTexture | null = null;

/**
 * Generates and caches a 512×512 stylized hand-painted facial anatomy texture
 * calibrated to `player_3d.glb` `Skin_Head` `planar_front` UVs:
 *   v = 0.00 (crown) .. 0.45 (brows/eyes) .. 0.64 (nose tip) .. 0.79 (mouth) .. 1.00 (chin)
 *
 * Paints expressive cheekbone planes, orbital AO, nose bridge highlight + nostril shadow,
 * philtrum/lip contour, chin cleft, and jawline/hairline framing in warm neutral tones
 * so multiplying by `material.color = skinCol` works naturally for every skin tone.
 */
export function getHandPaintedHeroFaceTexture(): THREE.CanvasTexture {
  if (cachedHandPaintedHeroFace) return cachedHandPaintedHeroFace;

  const size = 512;
  const { canvas, ctx, imageData } = createCanvasSurface(size);
  const data = imageData.data;

  // 1. Clean warm-ivory hand-painted base with subtle organic brush grain
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const grain = (tileNoise2D(u, v, 14, 1777) - 0.5) * 4.5;
      const fine = (tileNoise2D(u, v, 40, 1811) - 0.5) * 2.2;
      const d = grain + fine;
      data[idx] = clampByte(252 + d);
      data[idx + 1] = clampByte(244 + d * 0.92);
      data[idx + 2] = clampByte(238 + d * 0.85);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  // 2. Hairline & crown ambient occlusion shadow (top of head)
  const hairlineAo = ctx.createLinearGradient(0, 0, 0, size * 0.28);
  hairlineAo.addColorStop(0, 'rgba(92, 60, 48, 0.34)');
  hairlineAo.addColorStop(0.55, 'rgba(116, 78, 64, 0.16)');
  hairlineAo.addColorStop(1, 'rgba(116, 78, 64, 0)');
  ctx.fillStyle = hairlineAo;
  ctx.fillRect(0, 0, size, size * 0.28);

  // 3. Sculpted temple & jawline planar contour shadows (frames the face!)
  const leftContour = ctx.createLinearGradient(0, 0, size * 0.24, 0);
  leftContour.addColorStop(0, 'rgba(104, 66, 54, 0.36)');
  leftContour.addColorStop(0.55, 'rgba(132, 86, 70, 0.14)');
  leftContour.addColorStop(1, 'rgba(132, 86, 70, 0)');
  ctx.fillStyle = leftContour;
  ctx.fillRect(0, size * 0.22, size * 0.24, size * 0.78);

  const rightContour = ctx.createLinearGradient(size, 0, size * 0.76, 0);
  rightContour.addColorStop(0, 'rgba(104, 66, 54, 0.36)');
  rightContour.addColorStop(0.55, 'rgba(132, 86, 70, 0.14)');
  rightContour.addColorStop(1, 'rgba(132, 86, 70, 0)');
  ctx.fillStyle = rightContour;
  ctx.fillRect(size * 0.76, size * 0.22, size * 0.24, size * 0.78);

  // 4. Forehead & brow-ridge planar light catch
  const foreheadLight = ctx.createRadialGradient(
    size * 0.50,
    size * 0.32,
    12,
    size * 0.50,
    size * 0.33,
    size * 0.24,
  );
  foreheadLight.addColorStop(0, 'rgba(255, 253, 250, 0.30)');
  foreheadLight.addColorStop(1, 'rgba(255, 253, 250, 0)');
  ctx.fillStyle = foreheadLight;
  ctx.fillRect(size * 0.20, size * 0.15, size * 0.60, size * 0.34);

  // 5. Deep warm orbital eye-socket AO (aligns with Brows_Geo & Eyelids_Geo at v ≈ 0.45..0.52)
  const drawEyeSocket = (cx: number, cy: number) => {
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 46);
    g.addColorStop(0, 'rgba(112, 68, 54, 0.34)');
    g.addColorStop(0.55, 'rgba(134, 84, 68, 0.18)');
    g.addColorStop(1, 'rgba(134, 84, 68, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 50, cy - 50, 100, 100);
  };
  drawEyeSocket(size * 0.34, size * 0.47);
  drawEyeSocket(size * 0.66, size * 0.47);

  // 6. Nose bridge highlight + lateral nose shadows + crisp under-nose / nostril AO
  const noseBridge = ctx.createLinearGradient(size * 0.46, size * 0.45, size * 0.54, size * 0.45);
  noseBridge.addColorStop(0, 'rgba(128, 82, 66, 0.16)');
  noseBridge.addColorStop(0.5, 'rgba(255, 252, 248, 0.32)');
  noseBridge.addColorStop(1, 'rgba(128, 82, 66, 0.16)');
  ctx.fillStyle = noseBridge;
  ctx.fillRect(size * 0.45, size * 0.45, size * 0.10, size * 0.19);

  // Under-nose shadow wedge
  const underNose = ctx.createRadialGradient(
    size * 0.50,
    size * 0.655,
    4,
    size * 0.50,
    size * 0.655,
    28,
  );
  underNose.addColorStop(0, 'rgba(98, 56, 44, 0.38)');
  underNose.addColorStop(0.6, 'rgba(120, 72, 58, 0.16)');
  underNose.addColorStop(1, 'rgba(120, 72, 58, 0)');
  ctx.fillStyle = underNose;
  ctx.fillRect(size * 0.40, size * 0.60, size * 0.20, size * 0.12);

  // 7. Sculpted cheekbone highlights + warm rosy malar blush + hollow cheek planes
  const drawCheekbone = (side: -1 | 1) => {
    const cx = size * (0.5 + side * 0.23);
    const cy = size * 0.575;
    const blush = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
    blush.addColorStop(0, 'rgba(248, 198, 182, 0.30)');
    blush.addColorStop(0.55, 'rgba(255, 232, 222, 0.14)');
    blush.addColorStop(1, 'rgba(255, 232, 222, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 56, cy - 56, 112, 112);

    // Sub-cheekbone sculpted hollow plane (exact Reference #1 planar contour!)
    const hx = size * (0.5 + side * 0.28);
    const hy = size * 0.72;
    const hollow = ctx.createRadialGradient(hx, hy, 4, hx, hy, 56);
    hollow.addColorStop(0, 'rgba(116, 74, 58, 0.24)');
    hollow.addColorStop(1, 'rgba(116, 74, 58, 0)');
    ctx.fillStyle = hollow;
    ctx.fillRect(hx - 60, hy - 60, 120, 120);
  };
  drawCheekbone(-1);
  drawCheekbone(1);

  // 8. Philtrum + mouth corner AO + under-lip chin cleft shadow (Mouth_Geo at v ≈ 0.786)
  const chinCrease = ctx.createRadialGradient(
    size * 0.50,
    size * 0.835,
    4,
    size * 0.50,
    size * 0.835,
    30,
  );
  chinCrease.addColorStop(0, 'rgba(104, 62, 50, 0.32)');
  chinCrease.addColorStop(1, 'rgba(104, 62, 50, 0)');
  ctx.fillStyle = chinCrease;
  ctx.fillRect(size * 0.40, size * 0.78, size * 0.20, size * 0.12);

  // Lower jawline & under-chin AO
  const jawAo = ctx.createLinearGradient(0, size * 0.84, 0, size);
  jawAo.addColorStop(0, 'rgba(104, 64, 52, 0)');
  jawAo.addColorStop(0.55, 'rgba(104, 64, 52, 0.18)');
  jawAo.addColorStop(1, 'rgba(84, 48, 38, 0.38)');
  ctx.fillStyle = jawAo;
  ctx.fillRect(0, size * 0.84, size, size * 0.16);

  cachedHandPaintedHeroFace = finalizeCachedCanvasTexture(canvas, true, 8);
  return cachedHandPaintedHeroFace;
}

// ---------------------------------------------------------------------------
// 9. Pro Football Boots, Shorts & Socks Studio Realistic Textures (512×512)
// ---------------------------------------------------------------------------

/**
 * Generates and caches a 512×512 realistic pro football boot albedo texture
 * (`anisotropy = 8`):
 * - Textured leather/knit upper in `primaryHex` with quilted toe vamp stitching;
 * - Realistic top/center lace zone (padded tongue, metallic eyelets, crossed laces
 *   with depth shadow);
 * - Aerodynamic lateral speed stripes in `secondaryHex` + reinforced heel counter;
 * - Dark TPU/carbon soleplate along lower rim with sculpted stud/cleat relief.
 */
export function getHeroBootAlbedoTexture(
  primaryHex: string,
  secondaryHex: string
): THREE.CanvasTexture {
  const normPrimary = (primaryHex || '#1A1E28').trim().toUpperCase();
  const normSecondary = (secondaryHex || '#F59E0B').trim().toUpperCase();
  const cacheKey = `${normPrimary}|${normSecondary}`;

  const existing = heroBootAlbedoCache.get(cacheKey);
  if (existing) return existing;

  const size = 512;
  const { canvas, ctx, imageData } = createCanvasSurface(size);
  const data = imageData.data;

  const primary = parseColorSafe(normPrimary, '#1A1E28');
  const secondary = parseColorSafe(normSecondary, '#F59E0B');
  const primaryDark = shiftColorHsl(primary, 0.01, 0.04, -0.14);
  const primaryLight = shiftColorHsl(primary, -0.008, 0.03, 0.11);
  const secondaryDark = shiftColorHsl(secondary, 0.01, 0.04, -0.14);

  const pR = primary.r * 255;
  const pG = primary.g * 255;
  const pB = primary.b * 255;

  // 1. Base engineered leather / speed-knit upper grain
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const grain = (tileNoise2D(u, v, 48, 3109) - 0.5) * 14;
      const microKnit = Math.sin(u * Math.PI * 160) * Math.sin(v * Math.PI * 160) * 5;
      const studioGrad = (0.5 - v) * 16;

      data[idx] = clampByte(pR + grain + microKnit + studioGrad);
      data[idx + 1] = clampByte(pG + grain + microKnit + studioGrad);
      data[idx + 2] = clampByte(pB + grain + microKnit + studioGrad);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  // 2. Reinforced external heel counter (left/right edges wrapping seamlessly around rear)
  ctx.save();
  const drawHeelCounter = (x0: number, width: number) => {
    const g = ctx.createLinearGradient(x0, 200, x0, 430);
    g.addColorStop(0, colorToCss(primaryDark, 0.78));
    g.addColorStop(1, 'rgba(14, 17, 24, 0.90)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, 210, width, 224);

    // Molded heel counter contrast edge
    ctx.strokeStyle = colorToCss(secondary, 0.72);
    ctx.lineWidth = 3;
    ctx.strokeRect(x0 + 1, 210, width - 2, 222);

    // Subtle carbon diagonal micro-weave on heel cup
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1.5;
    for (let d = -220; d < width + 220; d += 10) {
      ctx.beginPath();
      ctx.moveTo(x0 + d, 210);
      ctx.lineTo(x0 + d + 120, 434);
      ctx.stroke();
    }
  };
  drawHeelCounter(0, 74);
  drawHeelCounter(size - 74, 74);
  ctx.restore();

  // 3. Aerodynamic lateral speed stripes in secondaryHex (mirrored on both flanks)
  ctx.save();
  const drawFlankStripe = (dir: 1 | -1) => {
    const cx = size * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 212, 256);
    ctx.quadraticCurveTo(cx + dir * 136, 286, cx + dir * 68, 354);
    ctx.lineTo(cx + dir * 82, 384);
    ctx.quadraticCurveTo(cx + dir * 150, 326, cx + dir * 216, 294);
    ctx.closePath();
    ctx.fillStyle = colorToCss(secondary);
    ctx.fill();

    // Secondary slim accent fin above main stripe
    ctx.beginPath();
    ctx.moveTo(cx + dir * 206, 232);
    ctx.quadraticCurveTo(cx + dir * 142, 256, cx + dir * 86, 308);
    ctx.lineTo(cx + dir * 92, 322);
    ctx.quadraticCurveTo(cx + dir * 148, 272, cx + dir * 208, 248);
    ctx.closePath();
    ctx.fillStyle = colorToCss(secondary, 0.85);
    ctx.fill();

    // Subtle rim bevel
    ctx.strokeStyle = colorToCss(secondaryDark, 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  drawFlankStripe(-1);
  drawFlankStripe(1);
  ctx.restore();

  // 4. Quilted leather vamp stitching on lower-front toe box (y = 304..422)
  ctx.save();
  ctx.lineCap = 'round';
  const vampArcs = [332, 358, 384, 408];
  for (const vy of vampArcs) {
    // Soft quilted pillow shadow
    ctx.strokeStyle = 'rgba(8, 10, 16, 0.34)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(154, vy + 2);
    ctx.quadraticCurveTo(256, vy - 18, 358, vy + 2);
    ctx.stroke();

    // Subtle top ridge highlight
    ctx.strokeStyle = colorToCss(primaryLight, 0.24);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(156, vy - 2);
    ctx.quadraticCurveTo(256, vy - 22, 356, vy - 2);
    ctx.stroke();

    // Fine vamp stitch dashes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(158, vy);
    ctx.quadraticCurveTo(256, vy - 20, 354, vy);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 5. Knit ankle collar trim at very top (y = 0..56)
  ctx.save();
  ctx.fillStyle = colorToCss(primaryDark);
  ctx.fillRect(0, 0, size, 48);
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x, 0, 2, 48);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(x + 3, 0, 2, 48);
  }
  // Collar contrast lip
  ctx.fillStyle = colorToCss(secondary, 0.92);
  ctx.fillRect(0, 44, size, 6);
  ctx.restore();

  // 6. Realistic center lace area (padded tongue + eyelets + crossed laces with depth shadow)
  ctx.save();
  const tongueX = 204;
  const tongueW = 104;
  const tongueY = 58;
  const tongueH = 238;

  // Recessed tongue throat
  const tongueGrad = ctx.createLinearGradient(tongueX, 0, tongueX + tongueW, 0);
  tongueGrad.addColorStop(0, 'rgba(8, 10, 16, 0.48)');
  tongueGrad.addColorStop(0.22, colorToCss(primaryDark, 0.92));
  tongueGrad.addColorStop(0.5, colorToCss(primary, 0.94));
  tongueGrad.addColorStop(0.78, colorToCss(primaryDark, 0.92));
  tongueGrad.addColorStop(1, 'rgba(8, 10, 16, 0.48)');
  ctx.fillStyle = tongueGrad;
  ctx.fillRect(tongueX, tongueY, tongueW, tongueH);

  // Lace eyestay leather panels flanking the tongue
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(tongueX - 18, tongueY + 6, 16, tongueH - 12);
  ctx.strokeRect(tongueX + tongueW + 2, tongueY + 6, 16, tongueH - 12);
  ctx.setLineDash([]);

  // 6 pairs of metallic eyelets + crisscrossed woven laces
  const laceRows = 6;
  const leftEyeX = tongueX - 8;
  const rightEyeX = tongueX + tongueW + 8;
  const rowStartY = tongueY + 22;
  const rowStep = 36;

  // Eyelets first
  for (let i = 0; i < laceRows; i++) {
    const ey = rowStartY + i * rowStep;
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.beginPath();
      ctx.arc(ex, ey, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = '#0D1017';
      ctx.fill();
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.62)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  // Crossed laces (shadow underneath, then braided lace cord + micro-highlight)
  const laceColor =
    primary.r + primary.g + primary.b > 2.1
      ? new THREE.Color('#1E2430')
      : new THREE.Color('#EEF2F7');
  const drawLaceSegment = (x0: number, y0: number, x1: number, y1: number) => {
    // Deep contact shadow on tongue
    ctx.strokeStyle = 'rgba(6, 8, 14, 0.52)';
    ctx.lineWidth = 9.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 3.5);
    ctx.lineTo(x1, y1 + 3.5);
    ctx.stroke();

    // Base lace ribbon
    ctx.strokeStyle = colorToCss(laceColor);
    ctx.lineWidth = 7.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Woven cord cross-hatch texture
    ctx.strokeStyle = 'rgba(15, 20, 30, 0.24)';
    ctx.lineWidth = 5.4;
    ctx.setLineDash([2.5, 3]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top edge soft highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 1.6);
    ctx.lineTo(x1, y1 - 1.6);
    ctx.stroke();
  };

  for (let i = 0; i < laceRows - 1; i++) {
    const yA = rowStartY + i * rowStep;
    const yB = rowStartY + (i + 1) * rowStep;
    drawLaceSegment(leftEyeX, yA, rightEyeX, yB);
    drawLaceSegment(rightEyeX, yA, leftEyeX, yB);
  }
  // Top horizontal bar lace
  drawLaceSegment(leftEyeX, rowStartY, rightEyeX, rowStartY);
  ctx.restore();

  // 7. Dark TPU/carbon soleplate + sculpted cleat/stud relief along bottom edge (y = 434..512)
  ctx.save();
  const soleY = 434;
  // Upper-to-sole welt shadow
  ctx.fillStyle = 'rgba(4, 6, 12, 0.65)';
  ctx.fillRect(0, soleY - 4, size, 8);

  // Dark carbon soleplate
  const soleGrad = ctx.createLinearGradient(0, soleY, 0, size);
  soleGrad.addColorStop(0, '#1B202C');
  soleGrad.addColorStop(0.45, '#11151E');
  soleGrad.addColorStop(1, '#090B10');
  ctx.fillStyle = soleGrad;
  ctx.fillRect(0, soleY, size, size - soleY);

  // Crisp metallic/accent soleplate trim stripe
  ctx.fillStyle = colorToCss(secondary, 0.78);
  ctx.fillRect(0, soleY + 4, size, 4);

  // Sculpted cleat/stud silhouettes along the bottom edge
  const studCount = 12;
  const studStep = size / studCount;
  for (let i = 0; i < studCount; i++) {
    const sx = i * studStep + studStep * 0.5;
    const sy = soleY + 26;
    const sw = 18;
    const sh = 42;

    // Stud shadow recess
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.beginPath();
    ctx.roundRect(sx - sw * 0.5 - 2, sy, sw + 4, sh, 4);
    ctx.fill();

    // Stud body
    const studGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    studGrad.addColorStop(0, '#2A3142');
    studGrad.addColorStop(0.6, '#181D28');
    studGrad.addColorStop(1, colorToCss(secondary, 0.85));
    ctx.fillStyle = studGrad;
    ctx.beginPath();
    ctx.roundRect(sx - sw * 0.5, sy + 2, sw, sh - 4, 3);
    ctx.fill();

    // Stud bevel highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();

  const tex = finalizeCachedCanvasTexture(canvas, true, 8);
  heroBootAlbedoCache.set(cacheKey, tex);
  return tex;
}

/**
 * Generates and caches 512×512 PBR maps (`bumpMap` + `roughnessMap`) aligned
 * with `getHeroBootAlbedoTexture`:
 * - `bumpMap`: pebbled leather/knit grain + quilted vamp stitching + raised
 *   eyelets & crossed laces + reinforced heel counter + soleplate studs.
 * - `roughnessMap`: semi-gloss synthetic/leather upper (`0.26–0.38`) and more
 *   matte soleplate, heel counter & woven laces (`0.58`).
 */
export function getHeroBootPbrMaps(): StylizedPbrMapSet {
  if (pbrCache.heroBoot) return pbrCache.heroBoot;

  const size = 512;
  const bump = createCanvasSurface(size);
  const rough = createCanvasSurface(size);
  const bData = bump.imageData.data;
  const rData = rough.imageData.data;

  // Precompute a 128×128 pebbled leather grain tile
  const tileSize = 128;
  const grainTile = new Float32Array(tileSize * tileSize);
  for (let py = 0; py < tileSize; py++) {
    const pv = py / tileSize;
    for (let px = 0; px < tileSize; px++) {
      const pu = px / tileSize;
      const pebble = 1 - tileWorley2D(pu, pv, 22, 3307);
      grainTile[py * tileSize + px] = pebble;
    }
  }

  // 1. Base leather/synthetic grain bump & semi-gloss upper roughness (0.26–0.38)
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const py = y & 127;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const pebble = grainTile[py * tileSize + (x & 127)];
      const crease = tileNoise2D(u, v, 16, 3371);
      const heightVal = clamp01(0.46 + pebble * 0.24 + (crease - 0.5) * 0.14);
      const bByte = clampByte(heightVal * 255);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      // Semi-gloss leather/synthetic upper: roughness 0.26 - 0.38
      const rVal = 0.26 + clamp01(1 - pebble * 0.78 - crease * 0.12) * 0.12;
      const rByte = clampByte(rVal * 255);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;
    }
  }

  bump.ctx.putImageData(bump.imageData, 0, 0);
  rough.ctx.putImageData(rough.imageData, 0, 0);

  const bCtx = bump.ctx;
  const rCtx = rough.ctx;

  // 2. Knit ankle collar (ribbed bump + matte roughness ~0.58 -> byte 148)
  bCtx.save();
  for (let x = 0; x < size; x += 6) {
    bCtx.fillStyle = 'rgb(186, 186, 186)';
    bCtx.fillRect(x, 0, 2.5, 48);
    bCtx.fillStyle = 'rgb(88, 88, 88)';
    bCtx.fillRect(x + 3, 0, 2.5, 48);
  }
  bCtx.restore();
  rCtx.fillStyle = 'rgb(148, 148, 148)';
  rCtx.fillRect(0, 0, size, 48);

  // 3. Reinforced heel counter edges & matte finish (~0.52 -> byte 133)
  bCtx.save();
  bCtx.strokeStyle = 'rgb(218, 218, 218)';
  bCtx.lineWidth = 3.5;
  bCtx.strokeRect(1, 210, 72, 222);
  bCtx.strokeRect(size - 73, 210, 72, 222);
  bCtx.restore();
  rCtx.fillStyle = 'rgb(133, 133, 133)';
  rCtx.fillRect(0, 210, 74, 224);
  rCtx.fillRect(size - 74, 210, 74, 224);

  // 4. Quilted vamp stitching grooves & raised stitches
  bCtx.save();
  bCtx.lineCap = 'round';
  for (const vy of [332, 358, 384, 408]) {
    bCtx.strokeStyle = 'rgb(64, 64, 64)';
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.moveTo(154, vy);
    bCtx.quadraticCurveTo(256, vy - 20, 358, vy);
    bCtx.stroke();

    bCtx.strokeStyle = 'rgb(214, 214, 214)';
    bCtx.lineWidth = 1.6;
    bCtx.setLineDash([5, 4]);
    bCtx.beginPath();
    bCtx.moveTo(158, vy);
    bCtx.quadraticCurveTo(256, vy - 20, 354, vy);
    bCtx.stroke();
    bCtx.setLineDash([]);
  }
  bCtx.restore();

  // 5. Recessed tongue, raised eyelets & crossed laces (matte laces 0.58 -> byte 148)
  const tongueX = 204;
  const tongueW = 104;
  const tongueY = 58;
  const tongueH = 238;
  bCtx.fillStyle = 'rgb(96, 96, 96)';
  bCtx.fillRect(tongueX, tongueY, tongueW, tongueH);
  rCtx.fillStyle = 'rgb(148, 148, 148)';
  rCtx.fillRect(tongueX - 10, tongueY, tongueW + 20, tongueH);

  const laceRows = 6;
  const leftEyeX = tongueX - 8;
  const rightEyeX = tongueX + tongueW + 8;
  const rowStartY = tongueY + 22;
  const rowStep = 36;

  bCtx.save();
  bCtx.lineCap = 'round';
  for (let i = 0; i < laceRows; i++) {
    const ey = rowStartY + i * rowStep;
    for (const ex of [leftEyeX, rightEyeX]) {
      bCtx.beginPath();
      bCtx.arc(ex, ey, 6, 0, Math.PI * 2);
      bCtx.fillStyle = 'rgb(44, 44, 44)';
      bCtx.fill();
      bCtx.strokeStyle = 'rgb(228, 228, 228)';
      bCtx.lineWidth = 2;
      bCtx.stroke();
    }
  }

  const drawLaceBump = (x0: number, y0: number, x1: number, y1: number) => {
    bCtx.strokeStyle = 'rgb(236, 236, 236)';
    bCtx.lineWidth = 7.4;
    bCtx.beginPath();
    bCtx.moveTo(x0, y0);
    bCtx.lineTo(x1, y1);
    bCtx.stroke();

    bCtx.strokeStyle = 'rgb(172, 172, 172)';
    bCtx.lineWidth = 5.0;
    bCtx.setLineDash([2.5, 3]);
    bCtx.beginPath();
    bCtx.moveTo(x0, y0);
    bCtx.lineTo(x1, y1);
    bCtx.stroke();
    bCtx.setLineDash([]);
  };

  for (let i = 0; i < laceRows - 1; i++) {
    const yA = rowStartY + i * rowStep;
    const yB = rowStartY + (i + 1) * rowStep;
    drawLaceBump(leftEyeX, yA, rightEyeX, yB);
    drawLaceBump(rightEyeX, yA, leftEyeX, yB);
  }
  drawLaceBump(leftEyeX, rowStartY, rightEyeX, rowStartY);
  bCtx.restore();

  // 6. Dark matte soleplate (roughness 0.58 -> byte 148) + strong stud bump relief
  const soleY = 434;
  rCtx.fillStyle = 'rgb(148, 148, 148)';
  rCtx.fillRect(0, soleY, size, size - soleY);

  bCtx.save();
  bCtx.fillStyle = 'rgb(84, 84, 84)';
  bCtx.fillRect(0, soleY, size, size - soleY);
  bCtx.fillStyle = 'rgb(198, 198, 198)';
  bCtx.fillRect(0, soleY + 3, size, 5);

  const studCount = 12;
  const studStep = size / studCount;
  for (let i = 0; i < studCount; i++) {
    const sx = i * studStep + studStep * 0.5;
    const sy = soleY + 26;
    bCtx.fillStyle = 'rgb(246, 246, 246)';
    bCtx.beginPath();
    bCtx.roundRect(sx - 9, sy + 2, 18, 38, 3);
    bCtx.fill();
  }
  bCtx.restore();

  pbrCache.heroBoot = {
    bumpMap: finalizeCachedCanvasTexture(bump.canvas, false, 8),
    roughnessMap: finalizeCachedCanvasTexture(rough.canvas, false, 8),
  };
  return pbrCache.heroBoot;
}

/**
 * Generates and caches a 512×512 realistic low-poly athletic shorts detail
 * texture (`anisotropy = 8`) in neutral-light values for clean multiplication
 * with any club shorts `mat.color`: gathered elastic waistband, twin-needle
 * side seams, breathable sports micro-weave, subtle drapery folds, hem AO, and
 * an optional discreet player number on the front-right leg.
 */
export function getHeroShortsDetailTexture(
  shirtNumber?: number,
  numberColorHex?: string
): THREE.CanvasTexture {
  const normNum =
    typeof shirtNumber === 'number' &&
    Number.isFinite(shirtNumber) &&
    shirtNumber >= 1 &&
    shirtNumber <= 99
      ? Math.round(shirtNumber)
      : null;
  const normColor = (numberColorHex || '').trim().toUpperCase();
  const cacheKey = `${normNum ?? ''}|${normColor}`;

  const existing = heroShortsDetailCache.get(cacheKey);
  if (existing) return existing;

  const size = 512;
  const { canvas, ctx, imageData } = createCanvasSurface(size);
  const data = imageData.data;

  // 1. Breathable athletic micro-weave base (#F0F2F5 .. #FFFFFF)
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const weave =
        Math.sin(u * Math.PI * 192) * 0.015 +
        Math.sin(v * Math.PI * 192) * 0.012;
      const fiber = (tileNoise2D(u, v, 32, 3613) - 0.5) * 0.032;
      const lum = clamp01(0.955 + weave + fiber);
      const byte = clampByte(lum * 255);
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = clampByte(Math.min(255, byte + 1));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  // 2. Gathered elastic waistband at top (y = 0..64)
  ctx.save();
  const waistH = 62;
  const waistGrad = ctx.createLinearGradient(0, 0, 0, waistH);
  waistGrad.addColorStop(0, 'rgba(18, 22, 32, 0.14)');
  waistGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
  waistGrad.addColorStop(1, 'rgba(14, 18, 28, 0.22)');
  ctx.fillStyle = waistGrad;
  ctx.fillRect(0, 0, size, waistH);

  // Subtle vertical elastic pleats along waistband
  for (let x = 0; x < size; x += 10) {
    ctx.fillStyle = 'rgba(14, 18, 28, 0.10)';
    ctx.fillRect(x, 2, 3, waistH - 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(x + 4, 2, 2, waistH - 4);
  }

  // Twin elastic channel stitch lines
  ctx.strokeStyle = 'rgba(16, 20, 30, 0.22)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(size, 22);
  ctx.moveTo(0, 44);
  ctx.lineTo(size, 44);
  ctx.moveTo(0, waistH);
  ctx.lineTo(size, waistH);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 3. Soft realistic athletic drapery folds & lower hem AO
  const paintShortsFold = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    width: number
  ) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(12, 16, 28, 0.065)';
    ctx.lineWidth = width * 1.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(12, 16, 28, 0.095)';
    ctx.lineWidth = width * 0.85;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = width * 0.45;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - width * 0.45);
    ctx.quadraticCurveTo(cx, cy - width * 0.45, x1, y1 - width * 0.45);
    ctx.stroke();
    ctx.restore();
  };

  paintShortsFold(96, 134, 152, 178, 198, 232, 9);
  paintShortsFold(416, 134, 360, 178, 314, 232, 9);
  paintShortsFold(168, 276, 256, 294, 344, 276, 10);
  paintShortsFold(120, 366, 186, 378, 238, 370, 8);
  paintShortsFold(392, 366, 326, 378, 274, 370, 8);

  // Lower hem shadow & crotch crease AO
  const hemAo = ctx.createLinearGradient(0, size - 96, 0, size);
  hemAo.addColorStop(0, 'rgba(12, 16, 28, 0)');
  hemAo.addColorStop(1, 'rgba(10, 14, 26, 0.22)');
  ctx.fillStyle = hemAo;
  ctx.fillRect(0, size - 96, size, 96);

  // 4. Twin-needle side seams & hem topstitch
  ctx.save();
  for (const sx of [126, size - 126]) {
    ctx.fillStyle = 'rgba(12, 16, 28, 0.14)';
    ctx.fillRect(sx - 2, waistH, 4, size - waistH);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sx - 4, waistH + 4);
    ctx.lineTo(sx - 4, size - 16);
    ctx.moveTo(sx + 4, waistH + 4);
    ctx.lineTo(sx + 4, size - 16);
    ctx.stroke();
  }
  // Bottom hem double stitch
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
  ctx.beginPath();
  ctx.moveTo(0, size - 20);
  ctx.lineTo(size, size - 20);
  ctx.moveTo(0, size - 15);
  ctx.lineTo(size, size - 15);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 5. Discreet player number on front-right thigh (u ≈ 0.39 -> x ≈ 200, lower hem y ≈ 388)
  if (normNum !== null) {
    const numStr = String(normNum);
    const numCol = normColor ? parseColorSafe(normColor, '#FFFFFF') : new THREE.Color('#FFFFFF');
    const numLuma = 0.299 * numCol.r + 0.587 * numCol.g + 0.114 * numCol.b;
    // Keep fill luminous enough to remain legible under mat.color multiplication
    const fillCol = numLuma < 0.35 ? numCol.clone().lerp(new THREE.Color('#FFFFFF'), 0.45) : numCol;

    ctx.save();
    ctx.translate(200, 388);
    ctx.scale(0.88, 1);
    ctx.font = `900 ${numStr.length >= 2 ? 44 : 48}px "Barlow Condensed", "Impact", "Arial Narrow", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    // Crisp dark contrast outline so number stands out on both light and dark shorts
    ctx.strokeStyle = 'rgba(10, 14, 24, 0.78)';
    ctx.lineWidth = 5;
    ctx.strokeText(numStr, 0, 0);

    ctx.fillStyle = colorToCss(fillCol);
    ctx.fillText(numStr, 0, 0);
    ctx.restore();
  }

  const tex = finalizeCachedCanvasTexture(canvas, true, 8);
  heroShortsDetailCache.set(cacheKey, tex);
  return tex;
}

/**
 * Generates and caches a 512×512 realistic low-poly football socks detail
 * texture (`anisotropy = 8`) in neutral-light values for clean multiplication
 * with any sock primary `mat.color`: vertical ribbed knit weave, contrasting
 * turn-over top cuff in `secondaryHex`, subtle shin-guard contour relief, and
 * ribbed ankle compression band.
 */
export function getHeroSocksDetailTexture(
  secondaryHex?: string
): THREE.CanvasTexture {
  const normSecondary = (secondaryHex || '#FFFFFF').trim().toUpperCase();
  const existing = heroSocksDetailCache.get(normSecondary);
  if (existing) return existing;

  const size = 512;
  const { canvas, ctx, imageData } = createCanvasSurface(size);
  const data = imageData.data;

  const secondary = parseColorSafe(normSecondary, '#FFFFFF');
  const secondaryDark = shiftColorHsl(secondary, 0.01, 0.04, -0.14);

  // 1. Vertical ribbed knit sock weave across full 512×512 surface
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // Crisp vertical rib columns (48 ribs around circumference)
      const rib = Math.sin(u * Math.PI * 96) * 0.5 + 0.5;
      // Fine horizontal knit stitch courses
      const course = Math.sin(v * Math.PI * 192 + rib * 1.2) * 0.5 + 0.5;
      const yarn = (tileNoise2D(u, v, 36, 3917) - 0.5) * 0.04;

      const lum = clamp01(0.89 + rib * 0.085 + course * 0.025 + yarn);
      const byte = clampByte(lum * 255);
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = clampByte(Math.min(255, byte + 1));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  // 2. Contrasting folded turn-over cuff at top (y = 0..84)
  ctx.save();
  const cuffH = 84;
  // Cuff fold shadow beneath turn-over edge
  const foldShadow = ctx.createLinearGradient(0, cuffH, 0, cuffH + 18);
  foldShadow.addColorStop(0, 'rgba(10, 14, 24, 0.30)');
  foldShadow.addColorStop(1, 'rgba(10, 14, 24, 0)');
  ctx.fillStyle = foldShadow;
  ctx.fillRect(0, cuffH, size, 18);

  // Secondary contrast cuff stripes
  ctx.fillStyle = colorToCss(secondary, 0.90);
  ctx.fillRect(0, 14, size, 24);
  ctx.fillStyle = colorToCss(secondary, 0.85);
  ctx.fillRect(0, 48, size, 12);

  // Preserve vertical knit rib texture over the contrast cuff stripes
  for (let x = 0; x < size; x += 5.333) {
    ctx.fillStyle = 'rgba(10, 14, 24, 0.14)';
    ctx.fillRect(x, 0, 2, cuffH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(x + 2.5, 0, 1.5, cuffH);
  }

  // Crisp top welt edge
  ctx.fillStyle = colorToCss(secondaryDark, 0.35);
  ctx.fillRect(0, 0, size, 5);
  ctx.restore();

  // 3. Subtle contoured shin-guard relief on front shin (centered at u = 0.5, y = 136..356)
  ctx.save();
  const sgX = size * 0.5;
  const sgTop = 142;
  const sgBot = 356;

  // Soft outer rim shadow of shin-guard under tensioned knit
  ctx.beginPath();
  ctx.moveTo(sgX - 68, sgTop + 18);
  ctx.quadraticCurveTo(sgX, sgTop - 12, sgX + 68, sgTop + 18);
  ctx.lineTo(sgX + 52, sgBot - 16);
  ctx.quadraticCurveTo(sgX, sgBot + 10, sgX - 52, sgBot - 16);
  ctx.closePath();

  const shinLift = ctx.createRadialGradient(sgX, 244, 16, sgX, 244, 118);
  shinLift.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  shinLift.addColorStop(0.7, 'rgba(255, 255, 255, 0.04)');
  shinLift.addColorStop(1, 'rgba(12, 16, 28, 0.10)');
  ctx.fillStyle = shinLift;
  ctx.fill();

  ctx.strokeStyle = 'rgba(12, 16, 28, 0.14)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Subtle vertical shin-guard ventilation channels
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  for (const dx of [-22, 0, 22]) {
    ctx.beginPath();
    ctx.moveTo(sgX + dx, sgTop + 34);
    ctx.lineTo(sgX + dx * 0.8, sgBot - 32);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Compression ankle support band & lower boot-collar AO (y = 396..512)
  ctx.save();
  ctx.fillStyle = 'rgba(12, 16, 28, 0.08)';
  ctx.fillRect(0, 396, size, 36);
  for (let y = 398; y < 432; y += 5) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(0, y, size, 1.5);
  }

  const ankleAo = ctx.createLinearGradient(0, 438, 0, size);
  ankleAo.addColorStop(0, 'rgba(10, 14, 24, 0)');
  ankleAo.addColorStop(1, 'rgba(10, 14, 24, 0.24)');
  ctx.fillStyle = ankleAo;
  ctx.fillRect(0, 438, size, size - 438);
  ctx.restore();

  const tex = finalizeCachedCanvasTexture(canvas, true, 8);
  heroSocksDetailCache.set(normSecondary, tex);
  return tex;
}

/**
 * Generates and caches a 512×512 neutral-light tailored suit wool twill
 * detail texture with stylized fabric drape folds, lapel shadow, fine seams,
 * and an optional pocket-square accent hint for coach/president/reporter.
 */
export function getCoachSuitDetailTexture(accentHex?: string): THREE.CanvasTexture {
  const normAccent = (accentHex || '').trim().toUpperCase();
  const existing = coachSuitDetailCache.get(normAccent);
  if (existing) return existing;

  const size = 512;
  const { canvas, ctx, imageData } = createCanvasSurface(size);
  const data = imageData.data;

  // 1. Fine diagonal wool twill base (neutral light #ECECF0..#FFFFFF for mat.color multiply)
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const twill = Math.sin((u + v) * Math.PI * 160) * 0.5 + 0.5;
      const woolSlub = tileNoise2D(u, v, 24, 1901) - 0.5;
      const lum = clamp01(0.935 + twill * 0.04 + woolSlub * 0.03);
      const byte = clampByte(lum * 255);
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = clampByte(Math.min(255, byte + 1));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  // 2. Top-down studio lighting & tailored waist AO
  const shoulderLift = ctx.createRadialGradient(size * 0.5, 96, 20, size * 0.5, 130, 260);
  shoulderLift.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  shoulderLift.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = shoulderLift;
  ctx.fillRect(0, 0, size, size);

  const hemAo = ctx.createLinearGradient(0, 320, 0, size);
  hemAo.addColorStop(0, 'rgba(18, 22, 34, 0)');
  hemAo.addColorStop(1, 'rgba(18, 22, 34, 0.24)');
  ctx.fillStyle = hemAo;
  ctx.fillRect(0, 320, size, size - 320);

  // Side torso tailoring shadows
  const drawSideShade = (centerX: number) => {
    const g = ctx.createLinearGradient(centerX - 48, 0, centerX + 48, 0);
    g.addColorStop(0, 'rgba(16, 20, 32, 0)');
    g.addColorStop(0.5, 'rgba(16, 20, 32, 0.16)');
    g.addColorStop(1, 'rgba(16, 20, 32, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(centerX - 48, 0, 96, size);
  };
  drawSideShade(124);
  drawSideShade(size - 124);

  // 3. Subtle tailored drape folds (chest & waist button tension)
  const paintSuitFold = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    width: number
  ) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(18, 22, 34, 0.12)';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = Math.max(1.5, width * 0.4);
    ctx.beginPath();
    ctx.moveTo(x0, y0 - width * 0.35);
    ctx.quadraticCurveTo(cx, cy - width * 0.35, x1, y1 - width * 0.35);
    ctx.stroke();
    ctx.restore();
  };

  paintSuitFold(160, 240, 206, 266, 248, 276, 8);
  paintSuitFold(352, 240, 306, 266, 264, 276, 8);
  paintSuitFold(174, 344, 212, 356, 244, 352, 7);
  paintSuitFold(338, 344, 300, 356, 268, 352, 7);

  // 4. Tailored lapel shadow & crisp pick-stitching around front V (u = 0.5)
  ctx.save();
  // Soft shadow cast under lapels
  ctx.strokeStyle = 'rgba(14, 18, 28, 0.22)';
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(192, 0);
  ctx.lineTo(256, 224);
  ctx.lineTo(320, 0);
  ctx.stroke();

  // Subtle raised lapel sheen
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(186, 0);
  ctx.lineTo(246, 214);
  ctx.moveTo(326, 0);
  ctx.lineTo(266, 214);
  ctx.stroke();

  // Fine pick-stitching along lapels & center placket
  ctx.strokeStyle = 'rgba(30, 34, 44, 0.18)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(182, 6);
  ctx.lineTo(244, 218);
  ctx.moveTo(330, 6);
  ctx.lineTo(268, 218);
  ctx.moveTo(256, 226);
  ctx.lineTo(256, size - 16);
  // Princess/tailoring side seams
  ctx.moveTo(132, 80);
  ctx.lineTo(132, size - 18);
  ctx.moveTo(size - 132, 80);
  ctx.lineTo(size - 132, size - 18);
  ctx.stroke();
  ctx.restore();

  // 5. Refined breast welt pocket & subtle pocket-square accent
  const px = 296;
  const py = 158;
  ctx.save();
  // Pocket shadow
  ctx.fillStyle = 'rgba(14, 18, 28, 0.24)';
  ctx.fillRect(px, py + 2, 42, 6);
  // Welt trim
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(px, py, 42, 3);

  // Subtle folded pocket square peek
  const sqColor = normAccent ? parseColorSafe(normAccent, '#F8FAFC') : new THREE.Color('#F8FAFC');
  ctx.fillStyle = colorToCss(sqColor, 0.88);
  ctx.beginPath();
  ctx.moveTo(px + 6, py);
  ctx.lineTo(px + 17, py - 9);
  ctx.lineTo(px + 28, py - 4);
  ctx.lineTo(px + 36, py - 10);
  ctx.lineTo(px + 38, py);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = finalizeCachedCanvasTexture(canvas, true);
  coachSuitDetailCache.set(normAccent, tex);
  return tex;
}

function getStudioContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTexture) return cachedContactShadowTexture;

  const size = 128;
  const { canvas, ctx } = createCanvasSurface(size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.48;

  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0.0, 'rgba(8, 12, 22, 0.94)');
  grad.addColorStop(0.28, 'rgba(10, 14, 26, 0.72)');
  grad.addColorStop(0.55, 'rgba(12, 16, 28, 0.34)');
  grad.addColorStop(0.78, 'rgba(12, 16, 28, 0.10)');
  grad.addColorStop(1.0, 'rgba(12, 16, 28, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = finalizeCachedCanvasTexture(canvas, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cachedContactShadowTexture = tex;
  return tex;
}

/**
 * Creates a soft radial studio contact shadow disc positioned at `y = 0.005`
 * beneath a character's feet to ground preview & ceremony models in studio lighting.
 */
export function createStudioContactShadow(
  radius = 0.55,
  opacity = 0.45
): THREE.Mesh {
  const safeRadius = Math.max(0.05, radius);
  const safeOpacity = clamp01(opacity);
  const geom = new THREE.PlaneGeometry(safeRadius * 2, safeRadius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getStudioContactShadowTexture(),
    transparent: true,
    opacity: safeOpacity,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = 'Studio_Contact_Shadow';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.005;
  mesh.renderOrder = 1;
  return mesh;
}

const heroNumberDecalCache = new Map<string, THREE.CanvasTexture>();

function getHeroNumberDecalTexture(
  shirtNumber: number,
  bgHex: string,
  size = 256
): THREE.CanvasTexture {
  const num = Math.max(1, Math.min(99, Math.floor(shirtNumber)));
  const bgCol = new THREE.Color(bgHex || '#1D4ED8');
  const lum = 0.2126 * bgCol.r + 0.7152 * bgCol.g + 0.0722 * bgCol.b;
  const fill = lum > 0.56 ? '#111827' : '#F8FAFC';
  const stroke = lum > 0.56 ? 'rgba(248,250,252,0.92)' : 'rgba(10,14,24,0.88)';
  const key = `${num}|${fill}|${size}`;
  const existing = heroNumberDecalCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const label = String(num);
  const fontSize = label.length >= 2 ? Math.round(size * 0.64) : Math.round(size * 0.72);
  ctx.font = `900 ${fontSize}px "Barlow Condensed", "Impact", "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(6, Math.round(size * 0.048));
  ctx.strokeStyle = stroke;
  ctx.strokeText(label, size * 0.5, size * 0.53);
  ctx.fillStyle = fill;
  ctx.fillText(label, size * 0.5, size * 0.53);

  const tex = finalizeCachedCanvasTexture(canvas, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  heroNumberDecalCache.set(key, tex);
  return tex;
}

const heroCrestDecalCache = new Map<string, THREE.CanvasTexture>();

function getHeroCrestDecalTexture(
  clubPrimaryHex: string,
  clubSecondaryHex: string,
  clubCode?: string
): THREE.CanvasTexture {
  const normPrimary = (clubPrimaryHex || '#1D4ED8').trim().toUpperCase();
  const normSecondary = (clubSecondaryHex || '#FFFFFF').trim().toUpperCase();
  const tag = (clubCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  const key = `${normPrimary}|${normSecondary}|${tag}`;
  const existing = heroCrestDecalCache.get(key);
  if (existing) return existing;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const primary = parseColorSafe(normPrimary, '#1D4ED8');
  const secondary = parseColorSafe(normSecondary, '#FFFFFF');
  const primaryDark = shiftColorHsl(primary, 0.01, 0.04, -0.14);

  const cx = size * 0.5;
  const cy = size * 0.53;
  const w = size * 0.64;
  const h = size * 0.72;

  const traceShield = (dy = 0) => {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.5, cy - h * 0.46 + dy);
    ctx.lineTo(cx + w * 0.5, cy - h * 0.46 + dy);
    ctx.lineTo(cx + w * 0.5, cy + h * 0.08 + dy);
    ctx.quadraticCurveTo(cx + w * 0.44, cy + h * 0.42 + dy, cx, cy + h * 0.54 + dy);
    ctx.quadraticCurveTo(cx - w * 0.44, cy + h * 0.42 + dy, cx - w * 0.5, cy + h * 0.08 + dy);
    ctx.closePath();
  };

  // Subtle drop shadow
  traceShield(3);
  ctx.fillStyle = 'rgba(6, 10, 20, 0.42)';
  ctx.fill();

  // Base fill
  traceShield(0);
  ctx.fillStyle = colorToCss(primaryDark);
  ctx.fill();

  // Interior heraldry clipped to shield
  ctx.save();
  traceShield(0);
  ctx.clip();

  // Diagonal split in secondary color
  ctx.fillStyle = colorToCss(secondary);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.55, cy + h * 0.45);
  ctx.lineTo(cx + w * 0.55, cy - h * 0.35);
  ctx.lineTo(cx + w * 0.55, cy + h * 0.6);
  ctx.closePath();
  ctx.fill();

  // Upper club bar
  ctx.fillStyle = colorToCss(primary);
  ctx.fillRect(cx - w * 0.55, cy - h * 0.5, w * 1.1, h * 0.32);

  // Subtle satin diagonal sheen
  const sheen = ctx.createLinearGradient(cx - w * 0.5, cy - h * 0.5, cx + w * 0.5, cy + h * 0.5);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  // Club acronym
  if (tag) {
    const pLum = 0.2126 * primary.r + 0.7152 * primary.g + 0.0722 * primary.b;
    ctx.fillStyle = pLum > 0.6 ? '#0F172A' : '#FFFBEB';
    ctx.font = '800 18px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, cx, cy - h * 0.31);
  }
  ctx.restore();

  // Metallic gold embroidered border
  traceShield(0);
  const borderGrad = ctx.createLinearGradient(cx - w * 0.5, cy - h * 0.5, cx + w * 0.5, cy + h * 0.5);
  borderGrad.addColorStop(0, '#FEF08A');
  borderGrad.addColorStop(0.5, '#E5B24C');
  borderGrad.addColorStop(1, '#9A6B21');
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  const tex = finalizeCachedCanvasTexture(canvas, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  heroCrestDecalCache.set(key, tex);
  return tex;
}

const DECAL_NAMES = [
  'Prancheta_Jersey_Crest_Decal',
  'Prancheta_Jersey_Back_Number',
  'Prancheta_Jersey_Front_Number',
  'Prancheta_Shorts_Number',
] as const;

/**
 * Attaches crisp, zero-distortion 3D decals directly to the `Chest` and `Thigh_R`
 * bones of `player_3d.glb`: left-chest club crest, back jersey number, and lower-right
 * shorts number.
 */
export function attachHeroShirtNumberDecals(
  model: THREE.Object3D,
  shirtNumber: number | undefined,
  jerseyPrimaryHex: string,
  shortsHex: string,
  clubSecondaryHex?: string,
  clubCode?: string
): void {
  const existingDecals: THREE.Object3D[] = [];
  model.traverse((obj) => {
    if ((DECAL_NAMES as readonly string[]).includes(obj.name)) {
      existingDecals.push(obj);
    }
  });
  for (const old of existingDecals) {
    old.parent?.remove(old);
    if (old instanceof THREE.Mesh) {
      old.geometry?.dispose();
      const mats = Array.isArray(old.material) ? old.material : [old.material];
      for (const m of mats) m?.dispose();
    }
  }

  const makeMat = (tex: THREE.CanvasTexture) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.40,
      metalness: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });

  let chestBone: THREE.Object3D | null = null;
  let hipsBone: THREE.Object3D | null = null;
  model.traverse((obj) => {
    if (!chestBone && obj.name === 'Chest') chestBone = obj;
    if (!hipsBone && obj.name === 'Hips') hipsBone = obj;
  });

  // 1. Left-chest club crest decal (flush on jersey surface — zero floating)
  const crestTex = getHeroCrestDecalTexture(
    jerseyPrimaryHex,
    clubSecondaryHex || '#FFFFFF',
    clubCode
  );
  const crestMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.056), makeMat(crestTex));
  crestMesh.name = 'Prancheta_Jersey_Crest_Decal';
  if (chestBone) {
    crestMesh.position.set(0.064, 0.044, 0.104);
    (chestBone as THREE.Object3D).add(crestMesh);
  } else {
    crestMesh.position.set(0.064, 1.134, 0.104);
    model.add(crestMesh);
  }

  if (typeof shirtNumber !== 'number' || !Number.isFinite(shirtNumber) || shirtNumber < 1) {
    return;
  }

  const jerseyTex = getHeroNumberDecalTexture(shirtNumber, jerseyPrimaryHex, 256);
  const shortsTex = getHeroNumberDecalTexture(shirtNumber, shortsHex, 128);

  // 2. Back of jersey (flush against back surface — zero pass-through)
  const backMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.195, 0.195), makeMat(jerseyTex));
  backMesh.name = 'Prancheta_Jersey_Back_Number';
  backMesh.rotation.set(0.02, Math.PI, 0);
  if (chestBone) {
    backMesh.position.set(0, -0.02, -0.106);
    (chestBone as THREE.Object3D).add(backMesh);
  } else {
    backMesh.position.set(0, 1.07, -0.106);
    model.add(backMesh);
  }

  // 3. Front right thigh on lower hem of shorts (flush against shorts surface)
  const shortsMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.058), makeMat(shortsTex));
  shortsMesh.name = 'Prancheta_Shorts_Number';
  if (hipsBone) {
    shortsMesh.position.set(-0.094, -0.185, 0.098);
    (hipsBone as THREE.Object3D).add(shortsMesh);
  } else {
    shortsMesh.position.set(-0.094, 0.615, 0.098);
    model.add(shortsMesh);
  }
}

// ---------------------------------------------------------------------------
// Real-time Cloth Motion Vertex Shader (SkinnedMesh-compatible)
// ---------------------------------------------------------------------------

export interface ClothUniforms {
  uClothTime: { value: number };
  uClothSpin: { value: number };
}

export interface ClothMotionOptions {
  minY: number;
  maxY: number;
  swayStrength: number;
  rippleStrength: number;
}

/**
 * Injects real-time cloth inertia and gentle breeze wave displacement into a
 * `MeshStandardMaterial` via `onBeforeCompile` (right after `#include <begin_vertex>`,
 * fully compatible with `SkinnedMesh` bone skinning).
 */
export function attachClothMotionShader(
  mat: THREE.MeshStandardMaterial,
  uniforms: ClothUniforms,
  options: ClothMotionOptions
): void {
  if (mat.userData.__clothShaderAttached) return;
  mat.userData.__clothShaderAttached = true;

  mat.customProgramCacheKey = () => 'prancheta_cloth_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClothTime = uniforms.uClothTime;
    shader.uniforms.uClothSpin = uniforms.uClothSpin;
    shader.uniforms.uClothMinY = { value: options.minY };
    shader.uniforms.uClothMaxY = { value: options.maxY };
    shader.uniforms.uClothSway = { value: options.swayStrength };
    shader.uniforms.uClothRipple = { value: options.rippleStrength };

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
uniform float uClothTime;
uniform float uClothSpin;
uniform float uClothMinY;
uniform float uClothMaxY;
uniform float uClothSway;
uniform float uClothRipple;`
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
{
  // Subtle natural fabric micro-breath ONLY — zero radial skirt flaring and zero
  // spin-twist lag that would cause the jersey to clip through numbers or crest.
  float clothW = pow(clamp((uClothMaxY - position.y) / max(0.001, uClothMaxY - uClothMinY), 0.0, 1.0), 2.0);
  float spinClamped = clamp(uClothSpin, -2.5, 2.5);
  float subtleLag = -spinClamped * uClothSway * clothW * 0.22;
  float wave1 = sin(uClothTime * 2.4 + position.x * 9.0 + position.y * 6.5);
  float wave2 = cos(uClothTime * 3.1 + position.z * 10.0 - position.y * 5.0);
  transformed.x += (-position.z * subtleLag) + wave1 * uClothRipple * clothW;
  transformed.z += (position.x * subtleLag) + wave2 * uClothRipple * 0.35 * clothW;
}`
    );
  };
  mat.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Reversible Humanized Test Mode (smooth normals + organic skin/eye finish)
// ---------------------------------------------------------------------------

interface LowPolyMaterialSnapshot {
  flatShading: boolean;
  roughness: number;
  envMapIntensity: number;
  emissiveHex: number;
  emissiveIntensity: number;
}

/**
 * Computes position-welded smooth vertex normals directly in place WITHOUT
 * changing vertex counts, indices, or `skinIndex`/`skinWeight` attributes.
 * Works on split-vertex Blender GLB `SkinnedMesh` exports where plain
 * `computeVertexNormals()` stays flat-faceted.
 */
function applyPositionWeldedSmoothNormals(geometry: THREE.BufferGeometry, smooth: boolean): void {
  const posAttr = geometry.getAttribute('position');
  if (!posAttr || posAttr.count === 0) return;

  if (!smooth) {
    const orig = geometry.userData.__origNormals as Float32Array | undefined;
    if (orig) {
      geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(orig), 3));
      geometry.attributes.normal.needsUpdate = true;
    }
    return;
  }

  let normalAttr = geometry.getAttribute('normal');
  if (!normalAttr) {
    geometry.computeVertexNormals();
    normalAttr = geometry.getAttribute('normal');
  }
  if (!normalAttr) return;

  if (!geometry.userData.__origNormals) {
    geometry.userData.__origNormals = new Float32Array(normalAttr.array as ArrayLike<number>);
  }

  let cachedSmooth = geometry.userData.__weldedSmoothNormals as Float32Array | undefined;
  if (!cachedSmooth) {
    const count = posAttr.count;
    const buckets = new Map<string, number[]>();
    for (let i = 0; i < count; i++) {
      const kx = Math.round(posAttr.getX(i) * 2000);
      const ky = Math.round(posAttr.getY(i) * 2000);
      const kz = Math.round(posAttr.getZ(i) * 2000);
      const key = `${kx},${ky},${kz}`;
      let list = buckets.get(key);
      if (!list) {
        list = [];
        buckets.set(key, list);
      }
      list.push(i);
    }

    const out = new Float32Array(count * 3);
    for (const indices of buckets.values()) {
      let nx = 0;
      let ny = 0;
      let nz = 0;
      for (let j = 0; j < indices.length; j++) {
        const idx = indices[j];
        nx += normalAttr.getX(idx);
        ny += normalAttr.getY(idx);
        nz += normalAttr.getZ(idx);
      }
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      for (let j = 0; j < indices.length; j++) {
        const idx = indices[j] * 3;
        out[idx] = nx;
        out[idx + 1] = ny;
        out[idx + 2] = nz;
      }
    }
    cachedSmooth = out;
    geometry.userData.__weldedSmoothNormals = cachedSmooth;
  }

  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cachedSmooth), 3));
  geometry.attributes.normal.needsUpdate = true;
}

/**
 * Toggles an experimental humanized studio look on a low-poly character GLTF
 * (100% reversible without reloading WebGL):
 * - Position-welded smooth vertex normals (works even on split-vertex SkinnedMeshes!)
 * - Soft subsurface-like skin warmth & wet studio eye specular
 * - Slightly more naturalistic head proportion (0.94×)
 */
export function applyHumanizedTestMode(model: THREE.Object3D, enabled: boolean): void {
  model.traverse((obj) => {
    const objNameLower = (obj.name || '').toLowerCase();

    // Keep head proportions strictly human (never double-shrink Head + Head_Rig into a pinhead)
    if (objNameLower === 'head_rig' || objNameLower.startsWith('head_rig.')) {
      const targetX = enabled ? 1.03 : 1.0;
      const targetY = enabled ? 0.96 : 1.0;
      const targetZ = enabled ? 1.03 : 1.0;
      const prevX = typeof obj.userData.__humanizedScaleX === 'number' ? obj.userData.__humanizedScaleX : 1.0;
      const prevY = typeof obj.userData.__humanizedScaleY === 'number' ? obj.userData.__humanizedScaleY : 1.0;
      const prevZ = typeof obj.userData.__humanizedScaleZ === 'number' ? obj.userData.__humanizedScaleZ : 1.0;
      if (Math.abs(targetX - prevX) > 1e-4 || Math.abs(targetY - prevY) > 1e-4) {
        obj.scale.set(
          obj.scale.x * (targetX / prevX),
          obj.scale.y * (targetY / prevY),
          obj.scale.z * (targetZ / prevZ),
        );
        obj.userData.__humanizedScaleX = targetX;
        obj.userData.__humanizedScaleY = targetY;
        obj.userData.__humanizedScaleZ = targetZ;
      }
    }

    if (!(obj instanceof THREE.Mesh)) return;

    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    let touchedSmoothGeometry = false;

    for (const mat of materials) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      const matNameLower = (mat.name || '').toLowerCase();
      const combined = `${objNameLower} ${matNameLower}`;

      const isEye =
        matNameLower.includes('mat_iris') ||
        matNameLower.includes('mat_sclera') ||
        matNameLower.includes('mat_pupil') ||
        combined.includes('iris') ||
        combined.includes('sclera') ||
        combined.includes('pupil');

      const isSkin =
        !isEye &&
        (matNameLower.includes('mat_skin') ||
          objNameLower.startsWith('skin_') ||
          (combined.includes('skin') && !combined.includes('hair') && !combined.includes('beard')));

      const isSmoothTarget =
        isSkin ||
        isEye ||
        matNameLower.includes('mat_hair') ||
        matNameLower.includes('mat_beard') ||
        matNameLower.includes('mat_brow') ||
        matNameLower.includes('mat_lip') ||
        matNameLower.includes('mat_jersey') ||
        matNameLower.includes('mat_shorts') ||
        objNameLower.startsWith('hair_') ||
        objNameLower.startsWith('beard_') ||
        objNameLower.startsWith('jersey_') ||
        objNameLower.startsWith('shorts_');

      if (!isSmoothTarget) continue;

      if (enabled) {
        if (!mat.userData.__humanizedActive) {
          const snap: LowPolyMaterialSnapshot = {
            flatShading: mat.flatShading,
            roughness: mat.roughness,
            envMapIntensity: mat.envMapIntensity,
            emissiveHex: mat.emissive.getHex(),
            emissiveIntensity: mat.emissiveIntensity,
          };
          mat.userData.__lowPolySnapshot = snap;
          mat.userData.__humanizedActive = true;
        }

        mat.flatShading = false;
        if (isSkin) {
          mat.roughness = 0.44;
          mat.envMapIntensity = 0.85;
          mat.emissive.set('#1A0B07');
          mat.emissiveIntensity = 0.08;
        } else if (isEye) {
          mat.roughness = 0.05;
          mat.envMapIntensity = 1.9;
        }
        mat.needsUpdate = true;
        touchedSmoothGeometry = true;
      } else if (mat.userData.__humanizedActive) {
        const snap = mat.userData.__lowPolySnapshot as LowPolyMaterialSnapshot | undefined;
        if (snap) {
          mat.flatShading = snap.flatShading;
          mat.roughness = snap.roughness;
          mat.envMapIntensity = snap.envMapIntensity;
          mat.emissive.setHex(snap.emissiveHex);
          mat.emissiveIntensity = snap.emissiveIntensity;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
        mat.userData.__humanizedActive = false;
        mat.needsUpdate = true;
      }
    }

    // Apply or restore position-welded smooth normals (SkinnedMesh-safe)
    if (touchedSmoothGeometry && obj.geometry instanceof THREE.BufferGeometry) {
      applyPositionWeldedSmoothNormals(obj.geometry, enabled);
    } else if (!enabled && obj.geometry instanceof THREE.BufferGeometry && obj.geometry.userData.__origNormals) {
      applyPositionWeldedSmoothNormals(obj.geometry, false);
    }
  });
}
