import * as THREE from 'three';
import { PITCH, createSeededRandom } from './dimensions';
import { SERIE_A_STADIUMS, type ClubStadiumProfile } from './clubs';

export interface StadiumTextures {
  pitchMap: THREE.CanvasTexture;
  pitchBump: THREE.CanvasTexture;
  pitchRoughness: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  netMap: THREE.CanvasTexture;
  glowMap: THREE.CanvasTexture;
  ledBoardMap: THREE.CanvasTexture;
  roofDeckMap: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  windowGridMap: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  {
    colorSpace,
    anisotropy,
    repeatX = 1,
    repeatY = 1,
  }: {
    colorSpace: THREE.ColorSpace;
    anisotropy: number;
    repeatX?: number;
    repeatY?: number;
  },
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-resolution stylized football pitch albedo tailored to the club stadium:
 * custom mowed stripes, turf type sheen, optional Olympic/dark athletics track, and crisp FIFA lines.
 */
function createPitchAlbedo(anisotropy: number, profile: ClubStadiumProfile): THREE.CanvasTexture {
  const totalW = PITCH.length + profile.pitch.runoffX * 2;
  const totalH = PITCH.width + profile.pitch.runoffZ * 2;
  const W = 2048;
  const H = Math.round((W * totalH) / totalW);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRandom(202701 + profile.id.length * 97 + profile.pitch.stripeCount * 13);

  const pxPerMeterX = W / totalW;
  const pxPerMeterZ = H / totalH;
  const xToPx = (x: number) => (x + totalW / 2) * pxPerMeterX;
  const zToPx = (z: number) => (z + totalH / 2) * pxPerMeterZ;

  // Base outer runoff
  ctx.fillStyle = profile.pitch.turfRunoff;
  ctx.fillRect(0, 0, W, H);

  const playLeft = xToPx(-PITCH.halfLength);
  const playRight = xToPx(PITCH.halfLength);
  const playTop = zToPx(-PITCH.halfWidth);
  const playBottom = zToPx(PITCH.halfWidth);
  const playW = playRight - playLeft;
  const playH = playBottom - playTop;

  // Optional athletics track or dark synthetic apron around the turf
  const trackStyle = profile.pitch.trackStyle;
  if (trackStyle === 'blue_athletics' || trackStyle === 'terracotta_athletics') {
    const trackBase = trackStyle === 'blue_athletics' ? '#1f3d5e' : '#5e322a';
    const trackLane =
      trackStyle === 'blue_athletics'
        ? 'rgba(182, 212, 240, 0.34)'
        : 'rgba(235, 214, 200, 0.32)';
    const trackBorder =
      trackStyle === 'blue_athletics' ? '#172e47' : '#42221c';

    ctx.fillStyle = trackBorder;
    ctx.fillRect(0, 0, W, H);

    // Draw recessed rounded Olympic track bands outside the grass margin
    const laneCount = 5;
    for (let l = laneCount; l >= 0; l--) {
      const padM = 1.6 + l * 0.92;
      const lx = xToPx(-PITCH.halfLength - padM);
      const ly = zToPx(-PITCH.halfWidth - padM);
      const lw = (PITCH.length + padM * 2) * pxPerMeterX;
      const lh = (PITCH.width + padM * 2) * pxPerMeterZ;
      ctx.fillStyle = l === 0 ? profile.pitch.turfRunoff : trackBase;
      ctx.strokeStyle = trackLane;
      ctx.lineWidth = l === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(lx, ly, lw, lh, Math.min(48, padM * pxPerMeterX * 0.9));
      ctx.fill();
      if (l > 0) ctx.stroke();
    }
  } else if (trackStyle === 'dark_ring') {
    ctx.fillStyle = '#181e26';
    ctx.fillRect(0, 0, W, H);
    // Keep clean green turf border 2.1m around playing field
    const padX = 2.1 * pxPerMeterX;
    const padZ = 2.0 * pxPerMeterZ;
    ctx.fillStyle = profile.pitch.turfRunoff;
    ctx.fillRect(playLeft - padX, playTop - padZ, playW + padX * 2, playH + padZ * 2);
  }

  // Alternating mowed stripes across turf area (extending slightly into turf runoff)
  const stripeCount = profile.pitch.stripeCount;
  const stripeW = PITCH.length / stripeCount;
  const turfPad = trackStyle === 'none' ? Math.max(profile.pitch.runoffX, profile.pitch.runoffZ) : 2.0;
  const turfClipLeft = Math.max(0, xToPx(-PITCH.halfLength - turfPad));
  const turfClipRight = Math.min(W, xToPx(PITCH.halfLength + turfPad));
  const turfClipTop = Math.max(0, zToPx(-PITCH.halfWidth - turfPad));
  const turfClipBottom = Math.min(H, zToPx(PITCH.halfWidth + turfPad));

  ctx.save();
  ctx.beginPath();
  ctx.rect(
    turfClipLeft,
    turfClipTop,
    turfClipRight - turfClipLeft,
    turfClipBottom - turfClipTop,
  );
  ctx.clip();

  const firstStripe = Math.floor((-totalW / 2 + PITCH.halfLength) / stripeW) - 1;
  const lastStripe = Math.ceil((totalW / 2 + PITCH.halfLength) / stripeW) + 1;
  for (let i = firstStripe; i <= lastStripe; i++) {
    const sx0 = xToPx(-PITCH.halfLength + i * stripeW);
    const sx1 = xToPx(-PITCH.halfLength + (i + 1) * stripeW);
    const isLight = Math.abs(i) % 2 === 0;
    const isInside = i >= 0 && i < stripeCount;
    ctx.fillStyle = isInside
      ? isLight
        ? profile.pitch.turfLight
        : profile.pitch.turfDark
      : profile.pitch.turfRunoff;
    ctx.fillRect(sx0, 0, sx1 - sx0 + 0.6, H);
  }

  // Subtle cross-pitch shading for depth
  const crossGrad = ctx.createLinearGradient(0, playTop, 0, playBottom);
  crossGrad.addColorStop(0, 'rgba(8, 16, 10, 0.28)');
  crossGrad.addColorStop(0.2, 'rgba(12, 24, 14, 0.06)');
  crossGrad.addColorStop(0.5, 'rgba(92, 136, 78, 0.09)');
  crossGrad.addColorStop(0.8, 'rgba(12, 24, 14, 0.06)');
  crossGrad.addColorStop(1, 'rgba(8, 16, 10, 0.26)');
  ctx.fillStyle = crossGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle mower pass bands
  for (let band = 0; band < 10; band++) {
    const by = (band / 10) * H;
    ctx.fillStyle = band % 2 === 0 ? 'rgba(255,255,255,0.014)' : 'rgba(0,0,0,0.024)';
    ctx.fillRect(0, by, W, H / 10);
  }

  // Organic turf mottling (synthetic turf stays crisper & more uniform)
  const mottleCount = profile.pitch.turfType === 'synthetic' ? 140 : 400;
  for (let i = 0; i < mottleCount; i++) {
    const cx = rng() * W;
    const cy = rng() * H;
    const rx = 28 + rng() * 90;
    const ry = 18 + rng() * 55;
    const dark = rng() > 0.48;
    const alphaScale = profile.pitch.turfType === 'synthetic' ? 0.5 : 1.0;
    ctx.fillStyle = dark
      ? `rgba(10, 22, 12, ${(0.016 + rng() * 0.02) * alphaScale})`
      : `rgba(88, 128, 72, ${(0.012 + rng() * 0.016) * alphaScale})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate blade micro-grain
  const grainCount = profile.pitch.turfType === 'synthetic' ? 11000 : 17000;
  for (let i = 0; i < grainCount; i++) {
    const gx = rng() * W;
    const gy = rng() * H;
    ctx.fillStyle =
      rng() > 0.5
        ? `rgba(102, 146, 82, ${0.032 + rng() * 0.04})`
        : `rgba(10, 22, 12, ${0.04 + rng() * 0.05})`;
    ctx.fillRect(gx, gy, 1 + rng() * 1.9, 1 + rng() * 1.3);
  }

  // Very gentle wear in goal mouths for natural pitches
  if (profile.pitch.turfType !== 'synthetic') {
    const addSoftPatch = (mx: number, mz: number, rX: number, rZ: number, alpha: number) => {
      const px = xToPx(mx);
      const py = zToPx(mz);
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(rX * pxPerMeterX, rZ * pxPerMeterZ);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, `rgba(116, 106, 70, ${alpha})`);
      grad.addColorStop(0.6, `rgba(84, 88, 56, ${alpha * 0.45})`);
      grad.addColorStop(1, 'rgba(84, 88, 56, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    addSoftPatch(-PITCH.halfLength + 1.8, 0, 4.2, 5.0, 0.2);
    addSoftPatch(PITCH.halfLength - 1.8, 0, 4.2, 5.0, 0.2);
    addSoftPatch(-PITCH.halfLength + PITCH.penaltySpotDistance, 0, 1.6, 1.6, 0.12);
    addSoftPatch(PITCH.halfLength - PITCH.penaltySpotDistance, 0, 1.6, 1.6, 0.12);
  }

  ctx.restore();

  // Ambient occlusion darkening right next to perimeter boards
  const edgeShadow = 44;
  const topAO = ctx.createLinearGradient(0, 0, 0, edgeShadow);
  topAO.addColorStop(0, 'rgba(6, 10, 14, 0.48)');
  topAO.addColorStop(1, 'rgba(6, 10, 14, 0)');
  ctx.fillStyle = topAO;
  ctx.fillRect(0, 0, W, edgeShadow);

  const botAO = ctx.createLinearGradient(0, H, 0, H - edgeShadow);
  botAO.addColorStop(0, 'rgba(6, 10, 14, 0.44)');
  botAO.addColorStop(1, 'rgba(6, 10, 14, 0)');
  ctx.fillStyle = botAO;
  ctx.fillRect(0, H - edgeShadow, W, edgeShadow);

  const leftAO = ctx.createLinearGradient(0, 0, edgeShadow, 0);
  leftAO.addColorStop(0, 'rgba(6, 10, 14, 0.48)');
  leftAO.addColorStop(1, 'rgba(6, 10, 14, 0)');
  ctx.fillStyle = leftAO;
  ctx.fillRect(0, 0, edgeShadow, H);

  const rightAO = ctx.createLinearGradient(W, 0, W - edgeShadow, 0);
  rightAO.addColorStop(0, 'rgba(6, 10, 14, 0.48)');
  rightAO.addColorStop(1, 'rgba(6, 10, 14, 0)');
  ctx.fillStyle = rightAO;
  ctx.fillRect(W - edgeShadow, 0, edgeShadow, H);

  // Crisp regulation white pitch lines
  const linePx = PITCH.lineWidth * pxPerMeterX;
  ctx.strokeStyle = 'rgba(232, 237, 230, 0.91)';
  ctx.fillStyle = 'rgba(232, 237, 230, 0.93)';
  ctx.lineWidth = linePx;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  const drawLines = () => {
    ctx.strokeRect(playLeft, playTop, playW, playH);

    const midX = xToPx(0);
    const midZ = zToPx(0);
    ctx.beginPath();
    ctx.moveTo(midX, playTop);
    ctx.lineTo(midX, playBottom);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, midZ, PITCH.centerCircleRadius * pxPerMeterX, 0, Math.PI * 2);
    ctx.stroke();

    for (const side of [-1, 1] as const) {
      const goalLineX = xToPx(side * PITCH.halfLength);
      const paDepthPx = PITCH.penaltyAreaDepth * pxPerMeterX;
      const paHalfWPx = PITCH.penaltyAreaWidth * 0.5 * pxPerMeterZ;
      const paX = side === -1 ? goalLineX : goalLineX - paDepthPx;
      ctx.strokeRect(paX, midZ - paHalfWPx, paDepthPx, paHalfWPx * 2);

      const gaDepthPx = PITCH.goalAreaDepth * pxPerMeterX;
      const gaHalfWPx = PITCH.goalAreaWidth * 0.5 * pxPerMeterZ;
      const gaX = side === -1 ? goalLineX : goalLineX - gaDepthPx;
      ctx.strokeRect(gaX, midZ - gaHalfWPx, gaDepthPx, gaHalfWPx * 2);

      const spotX = xToPx(side * (PITCH.halfLength - PITCH.penaltySpotDistance));
      const arcRadius = PITCH.centerCircleRadius * pxPerMeterX;
      const dxBox = Math.abs(xToPx(side * (PITCH.halfLength - PITCH.penaltyAreaDepth)) - spotX);
      const arcHalfAngle = Math.acos(Math.min(1, dxBox / arcRadius));
      ctx.beginPath();
      if (side === -1) {
        ctx.arc(spotX, midZ, arcRadius, -arcHalfAngle, arcHalfAngle);
      } else {
        ctx.arc(spotX, midZ, arcRadius, Math.PI - arcHalfAngle, Math.PI + arcHalfAngle);
      }
      ctx.stroke();
    }

    const cr = PITCH.cornerArcRadius * pxPerMeterX;
    ctx.beginPath();
    ctx.arc(playLeft, playTop, cr, 0, Math.PI * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(playRight, playTop, cr, Math.PI * 0.5, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(playRight, playBottom, cr, Math.PI, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(playLeft, playBottom, cr, Math.PI * 1.5, Math.PI * 2);
    ctx.stroke();

    // Subtle dugout technical areas along far touchline
    ctx.save();
    ctx.setLineDash([linePx * 1.6, linePx * 1.6]);
    ctx.lineWidth = linePx * 0.72;
    const techOuterZ = zToPx(-PITCH.halfWidth - 2.3);
    const techInnerZ = zToPx(-PITCH.halfWidth - 0.5);
    for (const side of [-1, 1] as const) {
      const tx0 = xToPx(side * 6.5);
      const tx1 = xToPx(side * 16.5);
      ctx.strokeRect(Math.min(tx0, tx1), techOuterZ, Math.abs(tx1 - tx0), techInnerZ - techOuterZ);
    }
    ctx.restore();
  };

  ctx.save();
  ctx.strokeStyle = 'rgba(10, 20, 12, 0.25)';
  ctx.lineWidth = linePx * 1.55;
  drawLines();
  ctx.restore();

  drawLines();

  const drawSpot = (mx: number, mz: number, radiusMeters: number) => {
    ctx.beginPath();
    ctx.arc(xToPx(mx), zToPx(mz), Math.max(2.6, radiusMeters * pxPerMeterX), 0, Math.PI * 2);
    ctx.fill();
  };
  drawSpot(0, 0, 0.34);
  drawSpot(-PITCH.halfLength + PITCH.penaltySpotDistance, 0, 0.28);
  drawSpot(PITCH.halfLength - PITCH.penaltySpotDistance, 0, 0.28);

  return configureTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
  });
}

function createGrassBump(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRandom(99117);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 9000; i++) {
    const v = Math.floor(96 + rng() * 68);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rng() * size, rng() * size, 1.5 + rng() * 2.2, 1.5 + rng() * 2.2);
  }
  for (let i = 0; i < 160; i++) {
    const v = Math.floor(110 + rng() * 38);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, 10 + rng() * 22, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(canvas, {
    colorSpace: THREE.NoColorSpace,
    anisotropy,
    repeatX: 10,
    repeatY: 7,
  });
}

function createGrassRoughness(
  anisotropy: number,
  profile: ClubStadiumProfile,
): THREE.CanvasTexture {
  const totalW = PITCH.length + profile.pitch.runoffX * 2;
  const W = 512;
  const H = 344;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const pxPerMeterX = W / totalW;
  const stripeW = PITCH.length / profile.pitch.stripeCount;
  ctx.fillStyle = 'rgb(218,218,218)';
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < profile.pitch.stripeCount; i++) {
    const sx0 = (-PITCH.halfLength + i * stripeW + totalW / 2) * pxPerMeterX;
    const sw = stripeW * pxPerMeterX + 0.5;
    const v =
      profile.pitch.turfType === 'synthetic'
        ? i % 2 === 0
          ? 184
          : 214
        : i % 2 === 0
          ? 198
          : 228;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(sx0, 0, sw, H);
  }

  return configureTexture(canvas, {
    colorSpace: THREE.NoColorSpace,
    anisotropy,
  });
}

function createConcreteTexture(
  anisotropy: number,
  baseHex: string,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRandom(55123);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4000; i++) {
    const bright = rng() > 0.5;
    ctx.fillStyle = bright
      ? `rgba(255,255,255,${0.015 + rng() * 0.025})`
      : `rgba(0,0,0,${0.04 + rng() * 0.06})`;
    ctx.fillRect(rng() * size, rng() * size, 2 + rng() * 4, 2 + rng() * 3);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.lineWidth = 2;
  for (let g = 0; g <= size; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(size, g);
    ctx.stroke();
  }

  return configureTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    repeatX: 6,
    repeatY: 4,
  });
}

function createNetTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const step = 16;
  ctx.strokeStyle = 'rgba(232, 238, 240, 0.72)';
  ctx.lineWidth = 2.0;

  for (let p = 0; p <= size; p += step) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  return configureTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    repeatX: 5,
    repeatY: 2.2,
  });
}

function createGlowTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 250, 238, 0.92)');
  grad.addColorStop(0.18, 'rgba(215, 228, 255, 0.46)');
  grad.addColorStop(0.45, 'rgba(130, 162, 215, 0.14)');
  grad.addColorStop(1, 'rgba(100, 130, 190, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return configureTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
  });
}

/**
 * Sleek dark architectural LED perimeter board with subtle club tone wash (zero text/ads/logos).
 */
function createLedBoardTexture(
  anisotropy: number,
  glowHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const W = 512;
  const H = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, glowHex);
  grad.addColorStop(0.18, '#141922');
  grad.addColorStop(0.85, '#0e1218');
  grad.addColorStop(1, '#090c11');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Thin crisp architectural accent line along top edge
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(0, 2, W, 3);
  ctx.globalAlpha = 1;

  // Vertical structural LED panel joints
  ctx.strokeStyle = 'rgba(6, 9, 14, 0.72)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  // Subtle ambient club color glow across center band
  const midGlow = ctx.createLinearGradient(0, 0, W, 0);
  midGlow.addColorStop(0, 'rgba(255,255,255,0)');
  midGlow.addColorStop(0.5, glowHex);
  midGlow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = midGlow;
  ctx.fillRect(0, 14, W, 34);
  ctx.globalAlpha = 1;

  return configureTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    repeatX: 4,
    repeatY: 1,
  });
}

function createRoofDeckTexture(
  anisotropy: number,
  deckHex: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = deckHex;
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.038)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(x + 2, 0, 3, size);
  }

  return configureTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    repeatX: 12,
    repeatY: 3,
  });
}

function createAsphaltTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRandom(314159);

  ctx.fillStyle = '#171b22';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3200; i++) {
    const light = rng() > 0.5;
    ctx.fillStyle = light
      ? `rgba(255,255,255,${0.014 + rng() * 0.022})`
      : `rgba(0,0,0,${0.06 + rng() * 0.08})`;
    ctx.fillRect(rng() * size, rng() * size, 1.5 + rng() * 2.5, 1.5 + rng() * 2.5);
  }

  return configureTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    repeatX: 12,
    repeatY: 2,
  });
}

function createWindowGridTexture(
  anisotropy: number,
  windowHex: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRandom(82741);

  ctx.fillStyle = '#161b24';
  ctx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 10;
  const cw = size / cols;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = rng();
      if (lit > 0.72) {
        ctx.fillStyle = windowHex;
        ctx.globalAlpha = 0.22 + rng() * 0.34;
      } else if (lit > 0.45) {
        ctx.fillStyle = '#26303d';
        ctx.globalAlpha = 0.55;
      } else {
        ctx.fillStyle = '#0e131a';
        ctx.globalAlpha = 0.8;
      }
      ctx.fillRect(c * cw + 5, r * rh + 6, cw - 10, rh - 11);
    }
  }
  ctx.globalAlpha = 1;

  return configureTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    repeatX: 1,
    repeatY: 1,
  });
}

export function createStadiumTextures(
  anisotropy: number,
  profile: ClubStadiumProfile = SERIE_A_STADIUMS[0],
): StadiumTextures {
  const pitchMap = createPitchAlbedo(anisotropy, profile);
  const pitchBump = createGrassBump(anisotropy);
  const pitchRoughness = createGrassRoughness(anisotropy, profile);
  const concreteMap = createConcreteTexture(anisotropy, profile.stands.concreteHex);
  const netMap = createNetTexture(anisotropy);
  const glowMap = createGlowTexture(anisotropy);
  const ledBoardMap = createLedBoardTexture(
    anisotropy,
    profile.boards.glowHex,
    profile.boards.accentHex,
  );
  const roofDeckMap = createRoofDeckTexture(anisotropy, profile.roof.deckHex);
  const asphaltMap = createAsphaltTexture(anisotropy);
  const windowGridMap = createWindowGridTexture(anisotropy, profile.exterior.nightWindowHex);

  return {
    pitchMap,
    pitchBump,
    pitchRoughness,
    concreteMap,
    netMap,
    glowMap,
    ledBoardMap,
    roofDeckMap,
    asphaltMap,
    windowGridMap,
    dispose() {
      pitchMap.dispose();
      pitchBump.dispose();
      pitchRoughness.dispose();
      concreteMap.dispose();
      netMap.dispose();
      glowMap.dispose();
      ledBoardMap.dispose();
      roofDeckMap.dispose();
      asphaltMap.dispose();
      windowGridMap.dispose();
    },
  };
}
