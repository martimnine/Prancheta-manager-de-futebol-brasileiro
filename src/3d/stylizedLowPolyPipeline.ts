import * as THREE from 'three';

/**
 * 3-Pillar Stylized Low-Poly 3D Pipeline for Prancheta (`player_3d.glb`).
 *
 * Pillar 1 — Selective Crease-Angle Normals (`applyCreaseAngleNormals`):
 *   Welds vertex normals by spatial position ONLY across adjacent faces whose
 *   dihedral angle is <= `creaseAngleDeg` (typically 35-42° on organic skin,
 *   32-36° on kit fabric, 26-30° on hair/boots). Produces smooth organic forms
 *   with crisp intentional "planes of light" on jaw, nose, collar, and seams —
 *   100% compatible with split-vertex `SkinnedMesh` without touching bone weights.
 *
 * Pillar 2 — Data-Driven Vertex-Color Gradient & Per-Face Tonal Variation:
 *   Eliminates flat plastic surfaces by applying subtle vertical gradients
 *   (shoulders +5%, lower hem -6%, warmer head / darker neck) and deterministic
 *   3-tone per-face variation on hair & beard for immediate sculpted volume.
 *
 * Pillar 3 — Lightweight 3D Procedural Noise + Gradient Shader (`attachStylizedSurfaceNoise`):
 *   Low-frequency 3D noise with exposed parameters (`noiseIntensity`, `noiseScale`,
 *   `gradientStrength`, `gradientMinY`, `gradientMaxY`) applied cleanly in GLSL
 *   with zero extra draw calls or texture uploads.
 */

export type StylizedMeshRegion =
  | 'skin_face'
  | 'skin_body'
  | 'jersey'
  | 'shorts'
  | 'socks'
  | 'boots'
  | 'hair'
  | 'beard';

export interface StylizedSurfaceNoiseParams {
  /** Amplitude of 3D low-frequency noise (0.03 = 3% luminance variation). */
  noiseIntensity: number;
  /** Spatial frequency in meters^-1 (higher = finer variation). */
  noiseScale: number;
  /** Vertical gradient boost from bottom (-) to top (+), e.g. 0.06 = ±6%. */
  gradientStrength: number;
  /** World/local Y bottom bound for vertical gradient. */
  gradientMinY: number;
  /** World/local Y top bound for vertical gradient. */
  gradientMaxY: number;
}

export const REGION_CREASE_ANGLES_DEG: Record<StylizedMeshRegion, number> = {
  skin_face: 30,
  skin_body: 34,
  jersey: 26,
  shorts: 28,
  socks: 32,
  boots: 24,
  hair: 20,
  beard: 22,
};

export const REGION_NOISE_PRESETS: Record<StylizedMeshRegion, StylizedSurfaceNoiseParams> = {
  skin_face: {
    noiseIntensity: 0.035,
    noiseScale: 16.0,
    gradientStrength: 0.055,
    gradientMinY: 0.0,
    gradientMaxY: 0.26,
  },
  skin_body: {
    noiseIntensity: 0.038,
    noiseScale: 10.0,
    gradientStrength: 0.05,
    gradientMinY: 0.12,
    gradientMaxY: 1.38,
  },
  jersey: {
    noiseIntensity: 0.042,
    noiseScale: 14.0,
    gradientStrength: 0.065,
    gradientMinY: 0.77,
    gradientMaxY: 1.30,
  },
  shorts: {
    noiseIntensity: 0.040,
    noiseScale: 14.0,
    gradientStrength: 0.055,
    gradientMinY: 0.52,
    gradientMaxY: 0.80,
  },
  socks: {
    noiseIntensity: 0.035,
    noiseScale: 18.0,
    gradientStrength: 0.05,
    gradientMinY: 0.08,
    gradientMaxY: 0.44,
  },
  boots: {
    noiseIntensity: 0.032,
    noiseScale: 24.0,
    gradientStrength: 0.06,
    gradientMinY: 0.0,
    gradientMaxY: 0.12,
  },
  hair: {
    noiseIntensity: 0.055,
    noiseScale: 22.0,
    gradientStrength: 0.075,
    gradientMinY: 0.05,
    gradientMaxY: 0.32,
  },
  beard: {
    noiseIntensity: 0.050,
    noiseScale: 26.0,
    gradientStrength: 0.06,
    gradientMinY: -0.02,
    gradientMaxY: 0.09,
  },
};

const creaseNormalCache = new WeakMap<THREE.BufferGeometry, Map<number, Float32Array>>();

/**
 * Computes and caches crease-angle split normals grouped by spatial vertex
 * position (1mm tolerance). Preserves exact vertex layout & SkinnedMesh weights.
 */
export function applyCreaseAngleNormals(
  geometry: THREE.BufferGeometry,
  creaseAngleDeg: number,
): void {
  const pos = geometry.getAttribute('position');
  if (!pos || pos.count < 3) return;

  const angleKey = Math.round(creaseAngleDeg);
  let geoMap = creaseNormalCache.get(geometry);
  if (!geoMap) {
    geoMap = new Map<number, Float32Array>();
    creaseNormalCache.set(geometry, geoMap);
  }

  const cached = geoMap.get(angleKey);
  if (cached && cached.length === pos.count * 3) {
    const existing = geometry.getAttribute('normal');
    if (existing && existing.array.length === cached.length) {
      (existing.array as Float32Array).set(cached);
      existing.needsUpdate = true;
    } else {
      geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cached), 3));
    }
    return;
  }

  const index = geometry.getIndex();
  const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
  const cosThreshold = Math.cos(THREE.MathUtils.degToRad(Math.max(1, Math.min(179, creaseAngleDeg))));

  // 1. Compute per-triangle face normals & spatial buckets
  const faceNormals = new Float32Array(triCount * 3);
  const vertFaceIndex = new Int32Array(pos.count).fill(-1);
  const bucketToVerts = new Map<string, number[]>();

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const fn = new THREE.Vector3();

  const quantizeKey = (i: number): string =>
    `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    fn.crossVectors(ab, ac);
    const len = fn.length();
    if (len > 1e-8) fn.divideScalar(len);
    else fn.set(0, 1, 0);

    faceNormals[t * 3] = fn.x;
    faceNormals[t * 3 + 1] = fn.y;
    faceNormals[t * 3 + 2] = fn.z;

    for (const vi of [i0, i1, i2]) {
      if (vertFaceIndex[vi] === -1) vertFaceIndex[vi] = t;
      const key = quantizeKey(vi);
      let list = bucketToVerts.get(key);
      if (!list) {
        list = [];
        bucketToVerts.set(key, list);
      }
      list.push(vi);
    }
  }

  // 2. Accumulate neighbor face normals whose angle <= creaseAngleDeg
  const outNormals = new Float32Array(pos.count * 3);
  for (const verts of bucketToVerts.values()) {
    for (let k = 0; k < verts.length; k++) {
      const vi = verts[k];
      const fSelf = vertFaceIndex[vi];
      if (fSelf < 0) {
        outNormals[vi * 3 + 1] = 1;
        continue;
      }
      const snx = faceNormals[fSelf * 3];
      const sny = faceNormals[fSelf * 3 + 1];
      const snz = faceNormals[fSelf * 3 + 2];

      let ax = snx;
      let ay = sny;
      let az = snz;

      for (let m = 0; m < verts.length; m++) {
        if (m === k) continue;
        const fOther = vertFaceIndex[verts[m]];
        if (fOther < 0) continue;
        const onx = faceNormals[fOther * 3];
        const ony = faceNormals[fOther * 3 + 1];
        const onz = faceNormals[fOther * 3 + 2];
        const dot = snx * onx + sny * ony + snz * onz;
        if (dot >= cosThreshold) {
          ax += onx;
          ay += ony;
          az += onz;
        }
      }

      const len = Math.hypot(ax, ay, az);
      if (len > 1e-6) {
        outNormals[vi * 3] = ax / len;
        outNormals[vi * 3 + 1] = ay / len;
        outNormals[vi * 3 + 2] = az / len;
      } else {
        outNormals[vi * 3] = snx;
        outNormals[vi * 3 + 1] = sny;
        outNormals[vi * 3 + 2] = snz;
      }
    }
  }

  geoMap.set(angleKey, outNormals);
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(outNormals), 3));
}

function deterministicHash3(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Pillar 3 (Vertex Color Layer): Writes subtle per-face tonal variation +
 * vertical gradient into `geometry.attributes.color` (grayscale/warm multiplier
 * that stacks cleanly with `material.color` and `material.map`).
 *
 * Especially impactful on `hair` and `beard`: distributes 3 harmonious shades
 * per face so native GLB hair meshes gain instant sculpted low-poly volume.
 */
export function applyStylizedVertexColorVariation(
  geometry: THREE.BufferGeometry,
  region: StylizedMeshRegion,
  params?: Partial<StylizedSurfaceNoiseParams>,
): void {
  const pos = geometry.getAttribute('position');
  if (!pos || pos.count < 3) return;

  const preset = REGION_NOISE_PRESETS[region];
  const noiseIntensity = params?.noiseIntensity ?? preset.noiseIntensity;
  const noiseScale = params?.noiseScale ?? preset.noiseScale;
  const gradientStrength = params?.gradientStrength ?? preset.gradientStrength;
  const minY = params?.gradientMinY ?? preset.gradientMinY;
  const maxY = params?.gradientMaxY ?? preset.gradientMaxY;
  const spanY = Math.max(0.001, maxY - minY);

  const isPerFacePalette = region === 'hair' || region === 'beard';
  const colors = new Float32Array(pos.count * 3);
  const index = geometry.getIndex();

  if (isPerFacePalette && !index) {
    // 3 harmonious shades distributed per triangle face + vertical root-to-tip gradient
    const paletteSteps = [0.89, 1.0, 1.09];
    const triCount = Math.floor(pos.count / 3);
    for (let t = 0; t < triCount; t++) {
      const i0 = t * 3;
      const cx = (pos.getX(i0) + pos.getX(i0 + 1) + pos.getX(i0 + 2)) / 3;
      const cy = (pos.getY(i0) + pos.getY(i0 + 1) + pos.getY(i0 + 2)) / 3;
      const cz = (pos.getZ(i0) + pos.getZ(i0 + 1) + pos.getZ(i0 + 2)) / 3;

      const h = deterministicHash3(
        Math.round(cx * noiseScale),
        Math.round(cy * noiseScale),
        Math.round(cz * noiseScale),
      );
      const bucket = h < 0.33 ? 0 : h < 0.68 ? 1 : 2;
      const faceTone = paletteSteps[bucket];
      const vFrac = THREE.MathUtils.clamp((cy - minY) / spanY, 0, 1);
      const grad = 1 + (vFrac - 0.45) * gradientStrength * 2;
      const lum = THREE.MathUtils.clamp(faceTone * grad, 0.72, 1.15);

      for (let k = 0; k < 3; k++) {
        const vi = (i0 + k) * 3;
        colors[vi] = lum;
        colors[vi + 1] = lum;
        colors[vi + 2] = Math.min(1.16, lum * 1.01);
      }
    }
  } else {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const vFrac = THREE.MathUtils.clamp((y - minY) / spanY, 0, 1);
      const grad = 1 + (vFrac - 0.5) * gradientStrength * 2;
      const n = (deterministicHash3(x * noiseScale, y * noiseScale, z * noiseScale) - 0.5) * 2;
      const lum = THREE.MathUtils.clamp(grad + n * noiseIntensity, 0.84, 1.12);

      // Subtle warm shift on upper face/cheeks for skin_face
      const warmBoost = region === 'skin_face' && vFrac > 0.35 && vFrac < 0.78 ? 0.015 : 0;
      colors[i * 3] = Math.min(1.15, lum + warmBoost);
      colors[i * 3 + 1] = lum;
      colors[i * 3 + 2] = Math.max(0.75, lum - warmBoost * 0.7);
    }
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Classifies a mesh in `player_3d.glb` into one of the 8 stylized low-poly regions
 * so each region receives its exact crease angle, roughness, and tonal noise preset.
 */
export function resolveStylizedMeshRegion(
  objNameLower: string,
  matNameLower: string,
): StylizedMeshRegion | null {
  if (objNameLower.startsWith('hair_') || matNameLower.includes('mat_hair')) return 'hair';
  if (objNameLower.startsWith('beard_') || matNameLower.includes('mat_beard')) return 'beard';
  if (objNameLower === 'skin_head' || objNameLower.startsWith('skin_head.')) return 'skin_face';
  if (objNameLower.startsWith('skin_') || matNameLower.includes('mat_skin')) return 'skin_body';
  if (
    objNameLower.startsWith('jersey_') ||
    matNameLower.includes('mat_jersey') ||
    matNameLower.includes('mat_outfit_primary')
  ) {
    return 'jersey';
  }
  if (objNameLower.startsWith('shorts_') || matNameLower.includes('mat_shorts')) return 'shorts';
  if (objNameLower.startsWith('socks_') || matNameLower.includes('mat_socks')) return 'socks';
  if (objNameLower.startsWith('boots_') || matNameLower.includes('mat_boots')) return 'boots';
  return null;
}

/**
 * Position-aware athletic proportion & natural relaxed resting pose solver.
 *
 * Scales skeleton bones from real height (cm), weight (kg / BMI), and position
 * (GOL / ZAG / LAT / VOL / MEI / PE / PD / ATA) while keeping `Head_Rig`
 * strictly undistorted (height ≈ 7.5–8 heads) and giving the torso realistic
 * sagittal chest depth (never flat in profile).
 */
export interface AthleticBodyMetrics {
  heightCm?: number;
  weightKg?: number;
  position?: string;
}

export function applyAthleticProportionsAndPose(
  model: THREE.Object3D,
  metrics?: AthleticBodyMetrics,
): void {
  const heightCm = THREE.MathUtils.clamp(metrics?.heightCm ?? 180, 165, 202);
  const weightKg = THREE.MathUtils.clamp(metrics?.weightKg ?? 76, 58, 102);
  const pos = (metrics?.position || '').toUpperCase();

  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM); // ~22–24 athletic baseline
  const bmiDelta = THREE.MathUtils.clamp((bmi - 23.0) / 8.0, -0.25, 0.35);

  // Position-specific athletic silhouette tuning (subtle & strictly human — never boxy or alien)
  const isGk = pos === 'GOL' || pos === 'GK';
  const isCb = pos === 'ZAG' || pos === 'CB';
  const isWinger = pos === 'PE' || pos === 'PD' || pos === 'LW' || pos === 'RW';
  const isSt = pos === 'ATA' || pos === 'CA' || pos === 'ST';

  const shoulderMul =
    1.0 + bmiDelta * 0.08 + (isGk ? 0.03 : isCb ? 0.03 : isSt ? 0.02 : isWinger ? -0.02 : 0);
  const chestDepthMul =
    1.03 + bmiDelta * 0.06 + (isCb || isSt ? 0.02 : 0);
  const waistMul = 0.98 + bmiDelta * 0.06;
  const thighBulkMul = 1.01 + bmiDelta * 0.10 + (isWinger || isSt ? 0.02 : 0);
  const armBulkMul = 1.0 + bmiDelta * 0.08 + (isGk ? 0.02 : 0);
  const legLengthMul = THREE.MathUtils.clamp(1.0 + ((heightCm - 180) / 180) * 0.25, 0.96, 1.04);

  model.traverse((obj) => {
    const n = (obj.name || '').toLowerCase();

    // Store pristine base transforms once so switching players never accumulates drift
    if (!(obj.userData.__basePoseRot instanceof THREE.Euler)) {
      obj.userData.__basePoseRot = obj.rotation.clone();
    }
    if (!(obj.userData.__basePoseScale instanceof THREE.Vector3)) {
      obj.userData.__basePoseScale = obj.scale.clone();
    }
    const baseRot = obj.userData.__basePoseRot as THREE.Euler;
    const baseScale = obj.userData.__basePoseScale as THREE.Vector3;

    if (n === 'chest') {
      obj.scale.set(
        baseScale.x * shoulderMul,
        baseScale.y,
        baseScale.z * chestDepthMul,
      );
      // Subtle athletic contrapposto turn so the athlete looks alive, not a rigid mannequin
      obj.rotation.set(baseRot.x, baseRot.y + 0.04, baseRot.z);
    } else if (n === 'spine') {
      obj.scale.set(
        baseScale.x * waistMul,
        baseScale.y,
        baseScale.z * (1.06 + bmiDelta * 0.12),
      );
    } else if (n === 'thigh_l' || n === 'thigh_r') {
      obj.scale.set(
        baseScale.x * thighBulkMul,
        baseScale.y * legLengthMul,
        baseScale.z * (thighBulkMul * 1.02),
      );
    } else if (n === 'shin_l' || n === 'shin_r') {
      obj.scale.set(
        baseScale.x * (1.02 + bmiDelta * 0.14),
        baseScale.y * legLengthMul,
        baseScale.z * (1.06 + bmiDelta * 0.16), // sculpted footballer calf depth
      );
    } else if (n === 'upperarm_l' || n === 'upperarm_r') {
      const side = n.endsWith('_l') ? 1 : -1;
      obj.scale.set(baseScale.x * armBulkMul, baseScale.y, baseScale.z * armBulkMul);
      // Natural relaxed A-pose (10–13° off torso, never stiff mannequin)
      obj.rotation.set(baseRot.x + 0.04, baseRot.y, baseRot.z + side * 0.06);
    } else if (n === 'forearm_l' || n === 'forearm_r') {
      // Natural 6–8° relaxed elbow flexion
      obj.rotation.set(baseRot.x - 0.11, baseRot.y, baseRot.z);
    }
  });
}

/**
 * Applies all 3 stylized low-poly pillars across every mesh of `player_3d.glb`:
 *   1. Selective crease-angle smooth normals (`flatShading = false`, crisp hard edges at 28-46°);
 *   2. Per-face / per-vertex gradient & tonal noise (`vertexColors = true` on non-decal meshes);
 *   3. Age-driven subtle silvering on hair/beard for veteran athletes (age >= 33);
 *   4. Athletic proportions (height/BMI/position) & relaxed resting pose.
 */
export function applyThreePillarStylizedLook(
  model: THREE.Object3D,
  options?: {
    playerAge?: number;
    heightCm?: number;
    weightKg?: number;
    position?: string;
  },
): void {
  applyAthleticProportionsAndPose(model, options);

  const age = options?.playerAge ?? 25;
  const silverFactor = age >= 33 ? THREE.MathUtils.clamp((age - 32) / 14, 0, 0.42) : 0;
  const silverTint = new THREE.Color('#B8BEC8');
  const offWhiteClamp = new THREE.Color('#F2F2EE');

  model.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
    const objNameLower = (obj.name || '').toLowerCase();
    // Skip 3D decals (numbers, crest) and eyes/eyelids/mouth/brows
    if (
      objNameLower.startsWith('prancheta_') ||
      objNameLower.includes('iris') ||
      objNameLower.includes('pupil') ||
      objNameLower.includes('sclera') ||
      objNameLower.includes('eyelid')
    ) {
      return;
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const primaryMat = mats[0] as THREE.MeshStandardMaterial | undefined;
    const matNameLower = (primaryMat?.name || '').toLowerCase();
    const region = resolveStylizedMeshRegion(objNameLower, matNameLower);
    if (!region) return;

    // Pillar 1: Selective crease-angle smooth normals (preserves hard edges on jaw/nose/collar/seams)
    const creaseDeg = REGION_CREASE_ANGLES_DEG[region];
    applyCreaseAngleNormals(obj.geometry, creaseDeg);

    // Pillar 2 & 3: Vertex-color gradient + per-face tonal noise
    applyStylizedVertexColorVariation(obj.geometry, region);

    for (const m of mats) {
      if (!(m instanceof THREE.MeshStandardMaterial)) continue;
      // Use smooth interpolation driven by our crease-angle split normals
      m.flatShading = false;
      m.vertexColors = true;
      // Clear roughnessMap so scalar roughness isn't double-multiplied into a waxy/plastic finish
      m.roughnessMap = null;
      if (region === 'skin_face' || region === 'skin_body' || region === 'hair' || region === 'beard' || region === 'socks') {
        m.bumpMap = null;
      } else if (m.bumpMap) {
        m.bumpScale = Math.min(m.bumpScale, 0.006);
      }
      m.metalness = region === 'boots' ? 0.08 : 0.0;

      // Never pure 100% #FFFFFF white on kits/socks — cap softly toward #F2F2EE
      if (
        (region === 'jersey' || region === 'shorts' || region === 'socks') &&
        m.color.r > 0.96 &&
        m.color.g > 0.96 &&
        m.color.b > 0.96
      ) {
        m.color.copy(offWhiteClamp);
      }

      if (region === 'skin_face' || region === 'skin_body') {
        m.roughness = 0.72;
      } else if (region === 'jersey' || region === 'shorts') {
        m.roughness = 0.86;
      } else if (region === 'socks') {
        m.roughness = 0.90;
      } else if (region === 'boots') {
        m.roughness = 0.36;
      } else if (region === 'hair' || region === 'beard') {
        m.roughness = 0.78;
        if (silverFactor > 0.01) {
          m.color.lerp(silverTint, silverFactor);
        }
      }
      m.needsUpdate = true;
    }
  });
}
