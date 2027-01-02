import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  applyHumanizedTestMode,
  applyStudioEnvironment,
  applyStylizedPbrToMaterial,
  attachClothMotionShader,
  attachHeroShirtNumberDecals,
  computeBrowColor,
  computeLipColor,
  createCharacterLifeController,
  ensureStylizedUVs,
  getCoachSuitDetailTexture,
  getHandPaintedHeroFaceTexture,
  getHeroBootAlbedoTexture,
  getHeroBootPbrMaps,
  getHeroJerseyAlbedoTexture,
  getHeroJerseyPbrMaps,
  getHeroShortsDetailTexture,
  getHeroSkinDetailTexture,
  getHeroSocksDetailTexture,
  getStylizedHairDetailTexture,
  getStylizedIrisTexture,
  isCachedStylizedTexture,
  resolveHeroJerseyPattern,
  type CharacterLifeController,
  type StylizedMaterialKind,
  type StylizedUvMode,
} from '../../3d/stylizedPbrTextures';
import { applyThreePillarStylizedLook } from '../../3d/stylizedLowPolyPipeline';
import { getOrCreateTattooTexture, type TattooRegion } from './tattooTexture';
import {
  clampRange,
  hashSeed,
  isWebGLAvailable,
  mixHexCss,
  parseHexToRgb,
  resolveCharacterStyle,
  resolveGoalkeeperKitColors,
  resolvePlayerAppearanceByMeta,
  type Negotiation3DStageProps,
  type NegotiationMood,
  type Player3DAppearanceOptions,
  type Player3DBeardStyle,
  type Player3DHairStyle,
  type Player3DTattooStyle,
  type PressConference3DStageProps,
  type PressStageCameraShot,
  type ResolvedCharacterStyle,
  type StageActionCue,
  type StageCharacterAppearance,
} from './stageAppearance';

export {
  isWebGLAvailable,
  resolveCharacterStyle,
  resolveGoalkeeperKitColors,
  resolvePlayerAppearanceByMeta,
};
export type {
  Negotiation3DStageProps,
  NegotiationMood,
  Player3DAppearanceOptions,
  Player3DBeardStyle,
  Player3DHairStyle,
  Player3DTattooStyle,
  PressConference3DStageProps,
  PressStageCameraShot,
  ResolvedCharacterStyle,
  StageActionCue,
  StageCharacterAppearance,
};

const SPONSOR_BRANDS = [
  'PRANCHETA',
  'BANCO SUL',
  'ENERGIA BR',
  'ARENA+',
  'SPORT TV',
] as const;

/**
 * Generates a high-resolution PES 2021 Master League step-and-repeat sponsor wall texture.
 */
function createSponsorWallTexture(
  clubPrimary: string,
  clubSecondary: string,
  clubShortName: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const lit = mixHexCss(clubPrimary, '#1C2C46', 0.78);
    const mid = mixHexCss(clubPrimary, '#0B1324', 0.62);
    const deep = mixHexCss(clubPrimary, '#050810', 0.36);

    const grad = ctx.createRadialGradient(1024, 280, 120, 1024, 480, 1380);
    grad.addColorStop(0, lit);
    grad.addColorStop(0.5, mid);
    grad.addColorStop(1, deep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle diagonal fabric sheen lines
    ctx.strokeStyle = 'rgba(255,255,255,0.025)';
    ctx.lineWidth = 2;
    for (let x = -1024; x < 3072; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 1024, 1024);
      ctx.stroke();
    }

    // Step-and-repeat grid of club shields + fictional sponsors
    const rows = 6;
    const cols = 8;
    const cellW = canvas.width / cols;
    const cellH = canvas.height / rows;
    const shortTag = (clubShortName || 'CLB').slice(0, 4).toUpperCase();

    for (let r = 0; r < rows; r++) {
      const rowOffset = r % 2 === 1 ? -cellW * 0.45 : cellW * 0.12;
      const cy = (r + 0.5) * cellH;
      for (let c = -1; c <= cols; c++) {
        const cx = (c + 0.5) * cellW + rowOffset;
        const isCrest = (r + c + 10) % 2 === 0;

        if (isCrest) {
          // Stylized minimal club shield
          ctx.save();
          ctx.translate(cx, cy);
          ctx.globalAlpha = 0.72;

          ctx.beginPath();
          ctx.moveTo(0, -34);
          ctx.lineTo(28, -24);
          ctx.lineTo(24, 10);
          ctx.quadraticCurveTo(18, 28, 0, 38);
          ctx.quadraticCurveTo(-18, 28, -24, 10);
          ctx.lineTo(-28, -24);
          ctx.closePath();

          ctx.fillStyle = mixHexCss(clubPrimary, '#0A101D', 0.72);
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(255,255,255,0.72)';
          ctx.stroke();

          // Accent diagonal stripe
          ctx.save();
          ctx.clip();
          ctx.fillStyle = clubSecondary || '#FFFFFF';
          ctx.globalAlpha = 0.28;
          ctx.fillRect(-34, -6, 68, 12);
          ctx.restore();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 18px "Barlow Condensed", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(shortTag, 0, 2);
          ctx.restore();
        } else {
          const brand = SPONSOR_BRANDS[(r * 3 + c + 10) % SPONSOR_BRANDS.length];
          ctx.save();
          ctx.translate(cx, cy);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          if (brand === 'PRANCHETA') {
            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            ctx.font = 'italic 800 28px "Barlow Condensed", system-ui, sans-serif';
            ctx.fillText('PRANCHETA', 0, 0);
          } else if (brand === 'BANCO SUL') {
            ctx.fillStyle = 'rgba(255,255,255,0.66)';
            ctx.save();
            ctx.translate(-74, 0);
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-6, -6, 12, 12);
            ctx.restore();
            ctx.font = '700 22px system-ui, sans-serif';
            ctx.fillText('BANCO SUL', 10, 0);
          } else if (brand === 'ENERGIA BR') {
            ctx.fillStyle = 'rgba(255,255,255,0.68)';
            ctx.font = '800 24px "Barlow Condensed", system-ui, sans-serif';
            ctx.fillText('ENERGIA BR', 0, 0);
          } else if (brand === 'ARENA+') {
            ctx.fillStyle = 'rgba(255,255,255,0.74)';
            ctx.font = '800 28px "Barlow Condensed", system-ui, sans-serif';
            ctx.fillText('ARENA+', 0, 0);
          } else {
            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif';
            ctx.fillText('SPORT', -22, 0);
            ctx.strokeStyle = 'rgba(255,255,255,0.58)';
            ctx.lineWidth = 2;
            ctx.strokeRect(22, -13, 38, 26);
            ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
            ctx.fillText('TV', 41, 1);
          }

          ctx.restore();
        }
      }
    }

    // Soft studio vignette baked into wall edges
    const vig = ctx.createRadialGradient(1024, 420, 320, 1024, 512, 1240);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,7,14,0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates warm honey-oak wood grain procedural texture for the press conference desk.
 */
function createWoodDeskTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
    baseGrad.addColorStop(0, '#D49E65');
    baseGrad.addColorStop(0.45, '#BA7F46');
    baseGrad.addColorStop(1, '#9A6331');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Organic longitudinal wood grain streaks
    for (let i = 0; i < 160; i++) {
      const y = (i / 160) * 512;
      const alpha = 0.03 + ((i * 37) % 10) * 0.008;
      ctx.strokeStyle = i % 3 === 0 ? `rgba(255,238,210,${alpha})` : `rgba(62,32,10,${alpha * 1.4})`;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 1024; x += 64) {
        const wave = Math.sin(x * 0.008 + i * 0.55) * 4 + Math.cos(x * 0.02 + i) * 1.5;
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }

    // Subtle plank join lines
    ctx.strokeStyle = 'rgba(54, 28, 10, 0.22)';
    ctx.lineWidth = 2;
    for (const py of [128, 256, 384]) {
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(1024, py);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.2, 1);
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

interface ProceduralCharacterRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  mouthMesh: THREE.Mesh;
  leftEyeGroup: THREE.Group;
  rightEyeGroup: THREE.Group;
}

/**
 * Builds a high-quality stylized 3D human bust + shoulders + arms resting on the press desk.
 */
function createStylizedCharacter3D(
  style: ResolvedCharacterStyle,
  accentColor: string,
  options?: { holdingMic?: boolean; isSeatedAtDesk?: boolean },
): ProceduralCharacterRig {
  const root = new THREE.Group();
  const torsoGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  root.add(torsoGroup);

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(style.skinHex),
    roughness: 0.58,
    metalness: 0.03,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(style.hairColor),
    roughness: 0.72,
    metalness: 0.05,
  });

  const accent = new THREE.Color(accentColor || '#1D4ED8');
  const darkSuit = new THREE.Color('#141A26');
  const whiteShirt = new THREE.Color('#F1F5F9');

  const bodyWidth =
    style.bodyType === 'forte' ? 1.12 : style.bodyType === 'atletico' ? 1.03 : 0.96;

  // --- TORSO & OUTFIT ---
  let mainOutfitColor = darkSuit;
  if (style.outfit === 'agasalho') mainOutfitColor = accent.clone().multiplyScalar(0.75);
  else if (style.outfit === 'polo') mainOutfitColor = accent.clone().multiplyScalar(0.65);
  else if (style.outfit === 'camisa') mainOutfitColor = accent.clone();

  const outfitMat = new THREE.MeshStandardMaterial({
    color: mainOutfitColor,
    roughness: style.outfit === 'terno' ? 0.68 : 0.58,
    metalness: 0.06,
  });

  const shirtMat = new THREE.MeshStandardMaterial({
    color: whiteShirt,
    roughness: 0.55,
    metalness: 0.02,
  });

  const tieMat = new THREE.MeshStandardMaterial({
    color: accent,
    roughness: 0.42,
    metalness: 0.14,
  });

  // Main chest/torso sculpted cylinder
  const chestGeo = new THREE.CylinderGeometry(0.24 * bodyWidth, 0.21 * bodyWidth, 0.56, 24);
  chestGeo.scale(1.18, 1, 0.68);
  const chestMesh = new THREE.Mesh(chestGeo, outfitMat);
  chestMesh.position.set(0, 0.96, 0);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torsoGroup.add(chestMesh);

  // Broad rounded shoulders
  const shoulderGeo = new THREE.SphereGeometry(0.145 * bodyWidth, 20, 16);
  const leftShoulder = new THREE.Mesh(shoulderGeo, outfitMat);
  leftShoulder.position.set(-0.27 * bodyWidth, 1.15, 0);
  leftShoulder.scale.set(1.0, 0.85, 0.85);
  leftShoulder.castShadow = true;
  torsoGroup.add(leftShoulder);

  const rightShoulder = new THREE.Mesh(shoulderGeo, outfitMat);
  rightShoulder.position.set(0.27 * bodyWidth, 1.15, 0);
  rightShoulder.scale.set(1.0, 0.85, 0.85);
  rightShoulder.castShadow = true;
  torsoGroup.add(rightShoulder);

  // Collar / Shirt / Tie / Zipper details by outfit
  if (style.outfit === 'terno') {
    // White dress shirt V-front
    const shirtFront = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.26, 4),
      shirtMat,
    );
    shirtFront.rotation.x = Math.PI;
    shirtFront.rotation.y = Math.PI / 4;
    shirtFront.position.set(0, 1.14, 0.135);
    shirtFront.scale.set(0.95, 1, 0.35);
    torsoGroup.add(shirtFront);

    // Suit lapels (left & right)
    const lapelGeo = new THREE.BoxGeometry(0.065, 0.28, 0.024);
    const lapelL = new THREE.Mesh(lapelGeo, outfitMat);
    lapelL.position.set(-0.075, 1.11, 0.158);
    lapelL.rotation.z = 0.26;
    lapelL.rotation.y = -0.15;
    torsoGroup.add(lapelL);

    const lapelR = new THREE.Mesh(lapelGeo, outfitMat);
    lapelR.position.set(0.075, 1.11, 0.158);
    lapelR.rotation.z = -0.26;
    lapelR.rotation.y = 0.15;
    torsoGroup.add(lapelR);

    // Club-colored tie knot + blade
    const tieKnot = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), tieMat);
    tieKnot.position.set(0, 1.21, 0.165);
    tieKnot.scale.set(1.0, 1.15, 0.55);
    torsoGroup.add(tieKnot);

    const tieBlade = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.24, 0.014), tieMat);
    tieBlade.position.set(0, 1.07, 0.164);
    torsoGroup.add(tieBlade);

    // Subtle pocket square
    const pocketSquare = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 0.01), tieMat);
    pocketSquare.position.set(0.14 * bodyWidth, 1.09, 0.152);
    pocketSquare.rotation.z = 0.08;
    torsoGroup.add(pocketSquare);
  } else if (style.outfit === 'agasalho') {
    // High athletic collar + central zip + club accent stripes
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.135, 0.09, 20),
      outfitMat,
    );
    collar.position.set(0, 1.25, 0.01);
    torsoGroup.add(collar);

    const zipMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.35,
      metalness: 0.7,
    });
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.42, 0.016), zipMat);
    zip.position.set(0, 1.06, 0.168);
    torsoGroup.add(zip);

    const stripeMat = new THREE.MeshStandardMaterial({
      color: '#F8FAFC',
      roughness: 0.5,
    });
    const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.015), stripeMat);
    stripeL.position.set(-0.22 * bodyWidth, 1.18, 0.08);
    stripeL.rotation.z = 0.52;
    torsoGroup.add(stripeL);

    const stripeR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.015), stripeMat);
    stripeR.position.set(0.22 * bodyWidth, 1.18, 0.08);
    stripeR.rotation.z = -0.52;
    torsoGroup.add(stripeR);
  } else {
    // Polo / jersey collar
    const collarMat = new THREE.MeshStandardMaterial({
      color: style.outfit === 'polo' ? darkSuit : whiteShirt,
      roughness: 0.55,
    });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.024, 10, 24), collarMat);
    collar.rotation.x = Math.PI / 2 + 0.2;
    collar.position.set(0, 1.24, 0.02);
    torsoGroup.add(collar);
  }

  // --- ARMS & FOREARMS ---
  const upperArmGeo = new THREE.CylinderGeometry(0.072 * bodyWidth, 0.062 * bodyWidth, 0.34, 16);
  const forearmGeo = new THREE.CylinderGeometry(0.058 * bodyWidth, 0.048 * bodyWidth, 0.32, 16);
  const handGeo = new THREE.SphereGeometry(0.048, 14, 12);

  if (options?.isSeatedAtDesk !== false) {
    // Left arm angled forward resting on the press desk
    const leftUpper = new THREE.Mesh(upperArmGeo, outfitMat);
    leftUpper.position.set(-0.31 * bodyWidth, 0.98, 0.09);
    leftUpper.rotation.set(0.58, 0, 0.24);
    leftUpper.castShadow = true;
    torsoGroup.add(leftUpper);

    const leftFore = new THREE.Mesh(forearmGeo, outfitMat);
    leftFore.position.set(-0.21 * bodyWidth, 0.81, 0.29);
    leftFore.rotation.set(Math.PI / 2 - 0.1, 0, -0.58);
    leftFore.castShadow = true;
    torsoGroup.add(leftFore);

    const leftHand = new THREE.Mesh(handGeo, skinMat);
    leftHand.position.set(-0.07, 0.785, 0.39);
    leftHand.scale.set(1.15, 0.65, 1.3);
    leftHand.castShadow = true;
    torsoGroup.add(leftHand);

    // Right arm resting on the press desk
    const rightUpper = new THREE.Mesh(upperArmGeo, outfitMat);
    rightUpper.position.set(0.31 * bodyWidth, 0.98, 0.09);
    rightUpper.rotation.set(0.58, 0, -0.24);
    rightUpper.castShadow = true;
    torsoGroup.add(rightUpper);

    const rightFore = new THREE.Mesh(forearmGeo, outfitMat);
    rightFore.position.set(0.21 * bodyWidth, 0.81, 0.29);
    rightFore.rotation.set(Math.PI / 2 - 0.1, 0, 0.58);
    rightFore.castShadow = true;
    torsoGroup.add(rightFore);

    const rightHand = new THREE.Mesh(handGeo, skinMat);
    rightHand.position.set(0.07, 0.785, 0.39);
    rightHand.scale.set(1.15, 0.65, 1.3);
    rightHand.castShadow = true;
    torsoGroup.add(rightHand);
  } else {
    // Standing / angled reporter posture
    const leftUpper = new THREE.Mesh(upperArmGeo, outfitMat);
    leftUpper.position.set(-0.31 * bodyWidth, 0.98, 0.03);
    leftUpper.rotation.z = 0.18;
    leftUpper.castShadow = true;
    torsoGroup.add(leftUpper);

    const rightUpper = new THREE.Mesh(upperArmGeo, outfitMat);
    rightUpper.position.set(0.31 * bodyWidth, 0.99, 0.12);
    rightUpper.rotation.set(0.8, 0, -0.22);
    rightUpper.castShadow = true;
    torsoGroup.add(rightUpper);

    if (options?.holdingMic) {
      const micHandleMat = new THREE.MeshStandardMaterial({
        color: '#1E242E',
        roughness: 0.35,
        metalness: 0.55,
      });
      const micGroup = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.013, 0.18, 12), micHandleMat);
      micGroup.add(handle);
      const micFlag = new THREE.Mesh(
        new THREE.BoxGeometry(0.056, 0.048, 0.056),
        new THREE.MeshStandardMaterial({ color: accent, roughness: 0.45 }),
      );
      micFlag.position.y = 0.04;
      micGroup.add(micFlag);
      const foam = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 14, 12),
        new THREE.MeshStandardMaterial({ color: '#11141A', roughness: 0.95 }),
      );
      foam.scale.set(1, 1.25, 1);
      foam.position.y = 0.115;
      micGroup.add(foam);
      micGroup.position.set(0.18, 1.13, 0.28);
      micGroup.rotation.set(-0.35, 0, 0.32);
      torsoGroup.add(micGroup);
    }
  }

  // --- NECK ---
  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.078, 0.16, 18),
    skinMat,
  );
  neckMesh.position.set(0, 1.29, 0.01);
  neckMesh.castShadow = true;
  torsoGroup.add(neckMesh);

  // --- HEAD GROUP (animated independently) ---
  headGroup.position.set(0, 1.46, 0.02);
  torsoGroup.add(headGroup);

  // Cranium + jaw sculpted by faceShape
  const headScaleX =
    style.faceShape === 'quadrado' ? 1.05 : style.faceShape === 'afilado' ? 0.93 : 0.99;
  const headScaleY =
    style.faceShape === 'quadrado' ? 1.08 : style.faceShape === 'afilado' ? 1.18 : 1.14;

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 28, 24), skinMat);
  cranium.scale.set(headScaleX, headScaleY, 1.02);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  // Sculpted jaw/chin
  const jawGeo = new THREE.CylinderGeometry(
    0.112 * headScaleX,
    style.faceShape === 'quadrado' ? 0.088 : 0.064,
    0.115,
    18,
  );
  const jaw = new THREE.Mesh(jawGeo, skinMat);
  jaw.position.set(0, -0.092, 0.025);
  jaw.scale.set(1, 1, 0.9);
  jaw.castShadow = true;
  headGroup.add(jaw);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.032, 12, 10);
  earGeo.scale(0.45, 1.25, 0.8);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.144 * headScaleX, -0.01, -0.005);
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.144 * headScaleX, -0.01, -0.005);
  headGroup.add(rightEar);

  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.068, 12), skinMat);
  nose.position.set(0, -0.018, 0.148);
  nose.rotation.x = 0.28;
  nose.scale.set(0.85, 1, 0.95);
  headGroup.add(nose);

  // --- EYES & EYEBROWS ---
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(style.eyeColor),
    roughness: 0.2,
  });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#090B10', roughness: 0.1 });

  const eyeScaleY = style.eyeStyle === 'focado' ? 0.78 : style.eyeStyle === 'largo' ? 1.12 : 0.95;

  const createEye = (x: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, 0.018, 0.126);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 12), scleraMat);
    sclera.scale.set(1.15, 0.72 * eyeScaleY, 0.6);
    g.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), irisMat);
    iris.position.set(0, 0, 0.011);
    iris.scale.set(1, 1, 0.45);
    g.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 10, 8), pupilMat);
    pupil.position.set(0, 0, 0.0155);
    pupil.scale.set(1, 1, 0.4);
    g.add(pupil);

    return g;
  };

  const leftEyeGroup = createEye(-0.048);
  const rightEyeGroup = createEye(0.048);
  headGroup.add(leftEyeGroup, rightEyeGroup);

  const browTilt = style.eyeStyle === 'focado' ? 0.16 : style.eyeStyle === 'largo' ? -0.06 : 0.04;
  const browGeo = new THREE.BoxGeometry(0.052, 0.012, 0.016);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.049, 0.048, 0.132);
  leftBrow.rotation.z = -browTilt;
  headGroup.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.049, 0.048, 0.132);
  rightBrow.rotation.z = browTilt;
  headGroup.add(rightBrow);

  // --- MOUTH (animated when speaking) ---
  const mouthMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6D3530'),
    roughness: 0.55,
  });
  const mouthMesh = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.014), mouthMat);
  mouthMesh.position.set(0, -0.075, 0.132);
  if (style.mouthStyle === 'sorriso') {
    mouthMesh.scale.set(1.12, 1.1, 1);
  }
  headGroup.add(mouthMesh);

  // --- HAIR ---
  if (style.hairStyle !== 'calvo') {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.151, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hairCap.scale.set(headScaleX * 1.02, headScaleY * 1.01, 1.04);
    hairCap.position.set(0, 0.012, -0.008);
    hairCap.castShadow = true;
    headGroup.add(hairCap);

    if (style.hairStyle === 'moicano') {
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.085, 0.22), hairMat);
      crest.position.set(0, 0.165, -0.01);
      crest.castShadow = true;
      headGroup.add(crest);
    } else if (style.hairStyle === 'ondulado') {
      const waveTop = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), hairMat);
      waveTop.scale.set(1.12, 0.55, 1.08);
      waveTop.position.set(0, 0.145, 0.015);
      waveTop.castShadow = true;
      headGroup.add(waveTop);
    } else if (style.hairStyle === 'preso') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), hairMat);
      bun.position.set(0, 0.085, -0.165);
      bun.castShadow = true;
      headGroup.add(bun);
    } else {
      // 'curto' — sleek sculpted side volume
      const topVolume = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 14), hairMat);
      topVolume.scale.set(1.06, 0.42, 1.02);
      topVolume.position.set(0, 0.135, 0.01);
      headGroup.add(topVolume);
    }
  }

  // --- BEARD ---
  if (style.beardStyle !== 'nenhuma') {
    const beardMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(style.hairColor),
      roughness: 0.88,
      metalness: 0.02,
    });
    if (style.beardStyle === 'cavanhaque') {
      const goatee = new THREE.Mesh(new THREE.SphereGeometry(0.054, 14, 12), beardMat);
      goatee.scale.set(0.95, 1.05, 0.65);
      goatee.position.set(0, -0.105, 0.105);
      headGroup.add(goatee);
    } else {
      const beardDepth = style.beardStyle === 'cheia' ? 1.12 : 1.02;
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(0.128, 20, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
        beardMat,
      );
      beard.scale.set(headScaleX * 1.01, beardDepth, 0.98);
      beard.position.set(0, -0.036, 0.024);
      headGroup.add(beard);
    }
  }

  return {
    root,
    torsoGroup,
    headGroup,
    mouthMesh,
    leftEyeGroup,
    rightEyeGroup,
  };
}

/**
 * Builds the 3D gooseneck conference microphone resting on the wooden desk.
 */
function createGooseneckMic3D(): THREE.Group {
  const micGroup = new THREE.Group();

  const baseMat = new THREE.MeshStandardMaterial({
    color: '#1A1F28',
    roughness: 0.36,
    metalness: 0.62,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: '#2B313C',
    roughness: 0.3,
    metalness: 0.78,
  });

  const foamMat = new THREE.MeshStandardMaterial({
    color: '#13161C',
    roughness: 0.94,
    metalness: 0.02,
  });

  // Weighted base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.032, 24), baseMat);
  base.position.y = 0.016;
  base.castShadow = true;
  base.receiveShadow = true;
  micGroup.add(base);

  // Subtle red live LED
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.006, 8, 8),
    new THREE.MeshStandardMaterial({
      color: '#EF4444',
      emissive: '#EF4444',
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  );
  led.position.set(0, 0.024, 0.068);
  micGroup.add(led);

  // Flexible gooseneck curve pointing toward the coach (-z)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.03, 0),
    new THREE.Vector3(0.012, 0.14, -0.025),
    new THREE.Vector3(0.018, 0.25, -0.075),
    new THREE.Vector3(0.008, 0.31, -0.145),
  ]);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.0075, 10, false), stemMat);
  stem.castShadow = true;
  micGroup.add(stem);

  // Acoustic foam capsule
  const capsule = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 14), foamMat);
  capsule.scale.set(0.95, 1.48, 0.95);
  capsule.position.set(0.006, 0.322, -0.168);
  capsule.rotation.x = -0.82;
  capsule.castShadow = true;
  micGroup.add(capsule);

  return micGroup;
}

function matchesNamedVariant(lowerName: string, expectedPrefix: string): boolean {
  return (
    lowerName === expectedPrefix ||
    lowerName.startsWith(`${expectedPrefix}.`) ||
    lowerName.startsWith(`${expectedPrefix}_`)
  );
}

function getParentNameLower(obj: THREE.Object3D): string {
  const p1 = (obj.parent?.name || '').toLowerCase();
  if (p1) return p1;
  return (obj.parent?.parent?.name || '').toLowerCase();
}

export function normalizeGltfModel(model: THREE.Object3D, targetHeight: number): number {
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const maxDim = Math.max(size.y, 0.001);
  const scale = targetHeight / maxDim;
  model.scale.setScalar(scale);
  model.userData.__baseScale = scale;

  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y;
  return scale;
}

function getInterlocutorModelUrl(role: 'president' | 'reporter' | 'player'): string {
  switch (role) {
    case 'president':
      return '/assets/models/president_3d.glb';
    case 'player':
      return '/assets/models/player_3d.glb';
    case 'reporter':
    default:
      return '/assets/models/reporter_3d.glb';
  }
}

const LOW_POLY_GLASSES_NAME = 'Prancheta_LowPoly_Glasses';

/**
 * Builds or retrieves a reusable procedural Low Poly 3D glasses rig parented to Head_Rig.
 * Positioned accurately over coach_3d.glb eyes (X=±0.032, Y=0.131, Z=0.085..0.098).
 */
function ensureLowPolyGlassesGroup(headRig: THREE.Object3D): THREE.Group {
  const existing = headRig.getObjectByName(LOW_POLY_GLASSES_NAME);
  if (existing instanceof THREE.Group) {
    return existing;
  }

  const root = new THREE.Group();
  root.name = LOW_POLY_GLASSES_NAME;
  root.visible = false;

  // --- 1. Executivo: thin rectangular dark frame + bridge + temples + lightly tinted lenses ---
  const execGroup = new THREE.Group();
  execGroup.name = 'Glasses_Executivo';

  const execFrameMat = new THREE.MeshStandardMaterial({
    color: '#141923',
    roughness: 0.34,
    metalness: 0.48,
  });
  const execLensMat = new THREE.MeshStandardMaterial({
    color: '#D8ECFF',
    roughness: 0.08,
    metalness: 0.14,
    transparent: true,
    opacity: 0.24,
  });

  const lensW = 0.045;
  const lensH = 0.026;
  const barT = 0.0042;
  const lensZ = 0.101;
  const eyeY = 0.131;

  for (const side of [-1, 1] as const) {
    const cx = side * 0.034;

    // Top & bottom rim bars
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(lensW, barT, barT), execFrameMat);
    topBar.position.set(cx, eyeY + lensH * 0.5, lensZ);
    execGroup.add(topBar);

    const bottomBar = new THREE.Mesh(new THREE.BoxGeometry(lensW, barT, barT), execFrameMat);
    bottomBar.position.set(cx, eyeY - lensH * 0.5, lensZ);
    execGroup.add(bottomBar);

    // Outer & inner rim bars
    const outerBar = new THREE.Mesh(
      new THREE.BoxGeometry(barT, lensH + barT, barT),
      execFrameMat,
    );
    outerBar.position.set(cx + side * (lensW * 0.5), eyeY, lensZ);
    execGroup.add(outerBar);

    const innerBar = new THREE.Mesh(
      new THREE.BoxGeometry(barT, lensH + barT, barT),
      execFrameMat,
    );
    innerBar.position.set(cx - side * (lensW * 0.5), eyeY, lensZ);
    execGroup.add(innerBar);

    // Translucent glass lens
    const lens = new THREE.Mesh(
      new THREE.BoxGeometry(lensW - barT * 0.8, lensH - barT * 0.8, 0.002),
      execLensMat,
    );
    lens.position.set(cx, eyeY, lensZ);
    execGroup.add(lens);

    // Temple arm from outer frame to ear
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.0045, 0.114), execFrameMat);
    temple.position.set(side * 0.068, eyeY + 0.005, 0.044);
    temple.rotation.y = side * -0.17;
    execGroup.add(temple);
  }

  // Nose bridge
  const execBridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, barT, barT), execFrameMat);
  execBridge.position.set(0, eyeY + 0.004, lensZ + 0.001);
  execGroup.add(execBridge);

  root.add(execGroup);

  // --- 2. Esportivo: wraparound dark sport frame + smoked shield lenses ---
  const sportGroup = new THREE.Group();
  sportGroup.name = 'Glasses_Esportivo';

  const sportFrameMat = new THREE.MeshStandardMaterial({
    color: '#0F141D',
    roughness: 0.28,
    metalness: 0.36,
  });
  const sportLensMat = new THREE.MeshStandardMaterial({
    color: '#0D1524',
    roughness: 0.1,
    metalness: 0.52,
    transparent: true,
    opacity: 0.82,
  });

  // Wraparound brow bar (center + angled sides)
  const browCenter = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.0075, 0.008), sportFrameMat);
  browCenter.position.set(0, eyeY + 0.0155, lensZ + 0.004);
  sportGroup.add(browCenter);

  // Sport center bridge
  const sportBridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.011, 0.008), sportFrameMat);
  sportBridge.position.set(0, eyeY + 0.005, lensZ + 0.005);
  sportGroup.add(sportBridge);

  for (const side of [-1, 1] as const) {
    // Angled smoked lens wing
    const wingLens = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.028, 0.004), sportLensMat);
    wingLens.position.set(side * 0.036, eyeY + 0.001, lensZ + 0.002);
    wingLens.rotation.y = side * -0.18;
    sportGroup.add(wingLens);

    // Lower sleek rim
    const lowerRim = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.0045, 0.006), sportFrameMat);
    lowerRim.position.set(side * 0.036, eyeY - 0.013, lensZ + 0.002);
    lowerRim.rotation.y = side * -0.18;
    sportGroup.add(lowerRim);

    // Wide sport temple arm wrapping to ear
    const sportTemple = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.009, 0.112), sportFrameMat);
    sportTemple.position.set(side * 0.072, eyeY + 0.006, 0.044);
    sportTemple.rotation.y = side * -0.15;
    sportGroup.add(sportTemple);
  }

  root.add(sportGroup);
  headRig.add(root);
  return root;
}

/**
 * Chooses the best procedural UV projection mode for a character mesh:
 * - `'cylindrical'` for anatomical/fitted regions (skin, head, neck, torso, arms, legs, jersey, shorts, socks)
 * - `'box'` for hair, beard, tailored suit/blazer, boots, shoes, accessories, and other props.
 */
function resolveMeshUvMode(objNameLower: string, parentNameLower: string): StylizedUvMode {
  const combined = `${objNameLower} ${parentNameLower}`;
  if (
    combined.includes('hair') ||
    combined.includes('beard') ||
    combined.includes('brow') ||
    combined.includes('terno') ||
    combined.includes('suit') ||
    combined.includes('blazer') ||
    combined.includes('jacket') ||
    combined.includes('coat') ||
    combined.includes('trouser') ||
    combined.includes('boot') ||
    combined.includes('shoe') ||
    combined.includes('glove') ||
    combined.includes('tie') ||
    combined.includes('mic') ||
    combined.includes('metal') ||
    combined.includes('glass')
  ) {
    return 'box';
  }
  if (
    combined.includes('skin') ||
    combined.includes('head') ||
    combined.includes('neck') ||
    combined.includes('face') ||
    combined.includes('torso') ||
    combined.includes('chest') ||
    combined.includes('arm') ||
    combined.includes('leg') ||
    combined.includes('jersey') ||
    combined.includes('shorts') ||
    combined.includes('sock') ||
    combined.includes('polo') ||
    combined.includes('agasalho') ||
    combined.includes('camisa') ||
    combined.includes('body')
  ) {
    return 'cylindrical';
  }
  return 'box';
}

/**
 * Resolves the PBR material category for secondary/prop materials that don't require
 * custom color tinting (socks, suit, shirt, tie, leather boots/shoes, gloves, metal/mic).
 */
function resolveSecondaryPbrKind(
  objNameLower: string,
  matNameLower: string,
  parentNameLower: string,
): StylizedMaterialKind | null {
  const combined = `${objNameLower} ${matNameLower} ${parentNameLower}`;
  if (matNameLower.includes('mat_metal') || matNameLower.includes('mat_mic') || combined.includes('metal') || combined.includes('mic') || combined.includes('button')) {
    return 'metal';
  }
  if (matNameLower.includes('mat_gloves') || combined.includes('glove')) {
    return 'gloves';
  }
  if (matNameLower.includes('mat_boots') || matNameLower.includes('mat_shoes') || combined.includes('boot') || combined.includes('shoe')) {
    return 'leather';
  }
  if (matNameLower.includes('mat_socks') || objNameLower.startsWith('socks_') || combined.includes('sock')) {
    return 'socks';
  }
  if (matNameLower.includes('mat_shorts') || objNameLower.startsWith('shorts_')) {
    return 'shorts';
  }
  if (matNameLower.includes('mat_jersey') || combined.includes('jersey')) {
    return 'jersey';
  }
  if (matNameLower.includes('mat_tie') || combined.includes('tie')) {
    return 'tie';
  }
  if (matNameLower.includes('mat_shirt') || objNameLower.startsWith('shirt_') || combined.includes('shirt')) {
    return 'shirt';
  }
  if (
    matNameLower.includes('mat_suit') ||
    matNameLower.includes('mat_blazer') ||
    matNameLower.includes('mat_trousers') ||
    combined.includes('suit') ||
    combined.includes('blazer') ||
    combined.includes('trouser') ||
    combined.includes('jacket') ||
    combined.includes('coat')
  ) {
    return 'suit';
  }
  return null;
}

/**
 * Generates per-arm cylindrical UVs for a combined left+right arm skin mesh (Outfit_polo),
 * mapping untouched arm vertices to the clean top skin strip (v = 0.99) when only one arm is tattooed.
 */
function applyCombinedArmsCylindricalUV(
  geometry: THREE.BufferGeometry,
  sideMask: 'all' | 'left' | 'right',
): void {
  if (geometry.userData.__tattooSideMask === sideMask && geometry.attributes.uv) return;
  const pos = geometry.attributes.position;
  if (!pos || pos.count === 0) return;

  let minY = Infinity;
  let maxY = -Infinity;
  let sumXL = 0;
  let countL = 0;
  let sumXR = 0;
  let countR = 0;
  let sumZ = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    sumZ += z;
    if (x >= 0) {
      sumXL += x;
      countL++;
    } else {
      sumXR += x;
      countR++;
    }
  }
  const cxL = countL > 0 ? sumXL / countL : 0.3;
  const cxR = countR > 0 ? sumXR / countR : -0.3;
  const cz = sumZ / pos.count;
  const spanY = Math.max(1e-5, maxY - minY);

  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const isLeft = x >= 0;
    const showHere =
      sideMask === 'all' || (sideMask === 'left' && isLeft) || (sideMask === 'right' && !isLeft);
    if (showHere) {
      const cx = isLeft ? cxL : cxR;
      uvs[i * 2] = Math.atan2(x - cx, z - cz) / (Math.PI * 2) + 0.5;
      uvs[i * 2 + 1] = (y - minY) / spanY;
    } else {
      uvs[i * 2] = 0.5;
      uvs[i * 2 + 1] = 0.99;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.userData.__tattooSideMask = sideMask;
}

/**
 * Synchronizes 100% of coachAppearance (hair, beard, outfit, skin tone, eye color,
 * face shape, body build, RPG sliders, glasses, tattoos, and custom outfit/accent colors)
 * onto the loaded coach_3d.glb model while remaining backward-compatible with older GLB versions.
 */
export function applyCoachAppearanceToGltf(
  model: THREE.Object3D,
  style: ResolvedCharacterStyle,
  clubPrimary: string,
) {
  const skinCol = new THREE.Color(style.skinHex);
  const lipCol = computeLipColor(style.skinHex);
  const hairCol = new THREE.Color(style.hairColor);
  const browCol = computeBrowColor(style.hairColor);
  const eyeCol = new THREE.Color(style.eyeColor);
  const clubCol = new THREE.Color(clubPrimary || '#1D4ED8');
  const accentHex = style.accentColor || clubPrimary || '#1D4ED8';
  const accentCol = style.accentColor ? new THREE.Color(style.accentColor) : clubCol.clone();
  const coachTattooStyle = style.tattooStyle ?? 'nenhuma';
  const coachTattooSeed =
    typeof style.tattooSeed === 'number' && Number.isFinite(style.tattooSeed)
      ? style.tattooSeed
      : 1;

  // Check if model has Outfit_camisa; otherwise map 'camisa' safely to 'polo'
  let hasCamisaOutfit = false;
  model.traverse((obj) => {
    const n = (obj.name || '').toLowerCase();
    if (matchesNamedVariant(n, 'outfit_camisa')) {
      hasCamisaOutfit = true;
    }
  });
  const targetOutfit =
    style.outfit === 'camisa' && !hasCamisaOutfit ? 'polo' : style.outfit;
  const primaryOutfitPbrKind: StylizedMaterialKind =
    targetOutfit === 'terno' ? 'suit' : 'jersey';
  const accentPbrKind: StylizedMaterialKind =
    targetOutfit === 'terno' ? 'tie' : 'jersey';

  const outfitPrimaryCol = style.outfitColor
    ? new THREE.Color(style.outfitColor)
    : targetOutfit === 'terno'
      ? new THREE.Color('#161D2B')
      : targetOutfit === 'agasalho'
        ? clubCol.clone().lerp(new THREE.Color('#0E1522'), 0.42)
        : targetOutfit === 'polo'
          ? clubCol.clone().lerp(new THREE.Color('#101827'), 0.24)
          : clubCol.clone();

  // Body build + RPG shoulderWidth subtle root scale
  const bodyScaleX =
    style.bodyType === 'forte' ? 1.08 : style.bodyType === 'atletico' ? 0.96 : 1.0;
  const baseScale =
    typeof model.userData.__baseScale === 'number'
      ? (model.userData.__baseScale as number)
      : model.scale.y || 1;
  model.scale.set(baseScale * bodyScaleX * style.shoulderWidth, baseScale, baseScale);

  // Face shape + RPG faceWidth & headHeight on Head_Rig
  const faceScaleX =
    style.faceShape === 'quadrado' ? 1.07 : style.faceShape === 'afilado' ? 0.92 : 1.0;

  const expectedHair =
    style.hairStyle === 'calvo' ? null : `hair_${style.hairStyle}`;
  const expectedBeard =
    style.beardStyle === 'nenhuma' ? null : `beard_${style.beardStyle}`;
  const expectedOutfit = `outfit_${targetOutfit}`;

  let headRigNode: THREE.Object3D | null = null;

  model.traverse((obj) => {
    const objNameLower = (obj.name || '').toLowerCase();

    // Face shape & RPG proportion scaling on Head_Rig
    if (objNameLower === 'head_rig' || objNameLower.startsWith('head_rig.')) {
      headRigNode = obj;
      if (!(obj.userData.__baseScale instanceof THREE.Vector3)) {
        obj.userData.__baseScale = obj.scale.clone();
      }
      const headBase = obj.userData.__baseScale as THREE.Vector3;
      obj.scale.set(
        headBase.x * faceScaleX * style.faceWidth,
        headBase.y * style.headHeight,
        headBase.z,
      );
    }

    // Hair visibility toggle (Hair_curto, Hair_ondulado, Hair_moicano, Hair_preso; all hidden if calvo)
    if (objNameLower.startsWith('hair_')) {
      obj.visible =
        expectedHair !== null && matchesNamedVariant(objNameLower, expectedHair);
    }

    // Beard visibility toggle (Beard_curta, Beard_cheia, Beard_cavanhaque; all hidden if nenhuma)
    if (objNameLower.startsWith('beard_')) {
      obj.visible =
        expectedBeard !== null && matchesNamedVariant(objNameLower, expectedBeard);
    }

    // Outfit visibility toggle (Outfit_terno, Outfit_agasalho, Outfit_polo)
    if (objNameLower.startsWith('outfit_')) {
      obj.visible = matchesNamedVariant(objNameLower, expectedOutfit);
    }

    if (!(obj instanceof THREE.Mesh)) return;
    const parentNameLower = getParentNameLower(obj);
    if (
      parentNameLower.startsWith('glasses_') ||
      parentNameLower === LOW_POLY_GLASSES_NAME.toLowerCase()
    ) {
      return;
    }
    obj.castShadow = true;
    obj.receiveShadow = true;

    // Ensure valid UVs BEFORE applying stylized PBR maps (preserves native UVs when present)
    const rawMatsForUv = Array.isArray(obj.material) ? obj.material : [obj.material];
    const isIrisMesh =
      objNameLower.includes('iris') ||
      parentNameLower.includes('iris') ||
      rawMatsForUv.some(
        (m) =>
          m instanceof THREE.MeshStandardMaterial &&
          ((m.name || '').toLowerCase().includes('mat_iris') ||
            (m.name || '').toLowerCase().includes('iris')),
      );
    const isHeadSkinMesh =
      objNameLower === 'skin_head' || objNameLower.startsWith('skin_head.');
    ensureStylizedUVs(
      obj.geometry,
      isIrisMesh || isHeadSkinMesh
        ? 'planar_front'
        : resolveMeshUvMode(objNameLower, parentNameLower),
    );

    // Procedural tattoos on Skin_Neck, Skin_Arm_L, and Skin_Arm_R (clone material so Skin_Head is never contaminated)
    const directTattooRegion = getSkinTattooRegion(objNameLower);
    if (directTattooRegion) {
      const tattooTex = getOrCreateTattooTexture(
        style.skinHex,
        directTattooRegion,
        coachTattooStyle,
        coachTattooSeed,
      );
      const rawMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = rawMats.map((rawMat) => {
        if (!(rawMat instanceof THREE.MeshStandardMaterial)) return rawMat;
        let targetMat = rawMat;
        if (tattooTex && !rawMat.userData.__isTattooCloned) {
          targetMat = rawMat.clone();
          targetMat.userData.__isTattooCloned = true;
        }
        if (tattooTex) {
          targetMat.map = tattooTex;
          targetMat.color.set('#FFFFFF');
        } else {
          targetMat.map = getHeroSkinDetailTexture();
          targetMat.color.copy(skinCol);
        }
        targetMat.needsUpdate = true;
        applyStylizedPbrToMaterial(targetMat, 'skin', { preserveExistingMap: true });
        return targetMat;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
      return;
    }

    const isPoloArmMesh =
      objNameLower.startsWith('outfit_polo') || parentNameLower.startsWith('outfit_polo');
    const rawMaterials = Array.isArray(obj.material) ? obj.material : [obj.material];
    let replacedMaterial = false;
    const updatedMaterials = rawMaterials.map((mat) => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
      const matNameLower = (mat.name || '').toLowerCase();
      const hasNativeMap = Boolean(mat.map) && !isCachedStylizedTexture(mat.map);

      // 1. Eyes (Pupil / Iris / Sclera — lively studio catchlight)
      if (
        matNameLower.includes('mat_pupil') ||
        matNameLower.includes('pupil') ||
        objNameLower.includes('pupil')
      ) {
        applyStylizedPbrToMaterial(mat, 'eye_pupil', { preserveExistingMap: true });
        return mat;
      }
      if (
        matNameLower.includes('mat_iris') ||
        matNameLower.includes('iris') ||
        objNameLower.startsWith('iris_') ||
        parentNameLower.startsWith('iris_')
      ) {
        ensureStylizedUVs(obj.geometry, 'planar_front');
        if (!hasNativeMap) {
          mat.map = getStylizedIrisTexture(style.eyeColor);
          mat.color.set('#FFFFFF');
          mat.needsUpdate = true;
        } else {
          mat.color.copy(eyeCol);
        }
        applyStylizedPbrToMaterial(mat, 'eye_iris', { preserveExistingMap: true });
        return mat;
      }
      if (
        matNameLower.includes('mat_sclera') ||
        matNameLower.includes('sclera') ||
        objNameLower.includes('sclera')
      ) {
        applyStylizedPbrToMaterial(mat, 'eye_sclera', { preserveExistingMap: true });
        return mat;
      }

      // 2. Lips / Mouth (natural skin-derived lip tone)
      if (
        matNameLower.includes('mat_lip') ||
        matNameLower.includes('lip') ||
        objNameLower.startsWith('mouth_') ||
        objNameLower.includes('mouth') ||
        parentNameLower.startsWith('mouth_')
      ) {
        mat.color.copy(lipCol);
        applyStylizedPbrToMaterial(mat, 'lip', { preserveExistingMap: true });
        return mat;
      }

      // 3. Eyebrows (natural hair-derived brow tone)
      if (
        matNameLower.includes('mat_brow') ||
        matNameLower.includes('brow') ||
        objNameLower.includes('brow') ||
        parentNameLower.includes('brow')
      ) {
        mat.color.copy(browCol);
        applyStylizedPbrToMaterial(mat, 'eyebrow', { preserveExistingMap: true });
        return mat;
      }

      // 4. Skin (Mat_Skin / Skin_*) — apply arm tattoos exclusively on Outfit_polo arm skin primitive
      if (
        matNameLower.includes('mat_skin') ||
        Boolean(mat.userData.__isCoachPoloArmSkin) ||
        objNameLower.startsWith('skin_') ||
        parentNameLower.startsWith('skin_')
      ) {
        if (isPoloArmMesh) {
          const hasLeft =
            coachTattooStyle === 'manga_esq' ||
            coachTattooStyle === 'duas_mangas' ||
            coachTattooStyle === 'mangas_e_pescoco';
          const hasRight =
            coachTattooStyle === 'antebraco_dir' ||
            coachTattooStyle === 'manga_dir' ||
            coachTattooStyle === 'duas_mangas' ||
            coachTattooStyle === 'mangas_e_pescoco';

          if (hasLeft || hasRight) {
            const sideMask: 'all' | 'left' | 'right' =
              hasLeft && hasRight ? 'all' : hasLeft ? 'left' : 'right';
            applyCombinedArmsCylindricalUV(obj.geometry, sideMask);
            const armRegion: TattooRegion = hasRight ? 'arm_r' : 'arm_l';
            const tattooTex = getOrCreateTattooTexture(
              style.skinHex,
              armRegion,
              coachTattooStyle,
              coachTattooSeed,
            );
            let targetMat = mat;
            if (tattooTex && !mat.userData.__isTattooCloned) {
              targetMat = mat.clone();
              targetMat.userData.__isTattooCloned = true;
              targetMat.userData.__isCoachPoloArmSkin = true;
              replacedMaterial = true;
            }
            if (tattooTex) {
              targetMat.map = tattooTex;
              targetMat.color.set('#FFFFFF');
            } else {
              targetMat.map = getHeroSkinDetailTexture();
              targetMat.color.copy(skinCol);
            }
            targetMat.needsUpdate = true;
            applyStylizedPbrToMaterial(targetMat, 'skin', { preserveExistingMap: true });
            return targetMat;
          }

          if (mat.userData.__isTattooCloned) {
            mat.map = getHeroSkinDetailTexture();
            mat.color.copy(skinCol);
            mat.needsUpdate = true;
            applyStylizedPbrToMaterial(mat, 'skin', { preserveExistingMap: true });
            return mat;
          }
        }
        if (!mat.map || isCachedStylizedTexture(mat.map)) {
          mat.map = isHeadSkinMesh
            ? getHandPaintedHeroFaceTexture()
            : getHeroSkinDetailTexture();
          mat.needsUpdate = true;
        }
        mat.color.copy(skinCol);
        applyStylizedPbrToMaterial(mat, 'skin', { preserveExistingMap: true });
        return mat;
      }

      // 5. Hair (Mat_Hair / Hair_*)
      if (
        matNameLower.includes('mat_hair') ||
        objNameLower.startsWith('hair_') ||
        parentNameLower.startsWith('hair_')
      ) {
        if (!hasNativeMap) {
          mat.map = getStylizedHairDetailTexture();
          mat.needsUpdate = true;
        }
        mat.color.copy(hairCol);
        applyStylizedPbrToMaterial(mat, 'hair', { preserveExistingMap: true });
        return mat;
      }

      // 6. Beard (Mat_Beard / Beard_*)
      if (
        matNameLower.includes('mat_beard') ||
        objNameLower.startsWith('beard_') ||
        parentNameLower.startsWith('beard_')
      ) {
        if (!hasNativeMap) {
          mat.map = getStylizedHairDetailTexture();
          mat.needsUpdate = true;
        }
        mat.color.copy(hairCol);
        applyStylizedPbrToMaterial(mat, 'beard', { preserveExistingMap: true });
        return mat;
      }

      // 7. Club Accent / Tie (Mat_Accent)
      if (matNameLower.includes('mat_accent')) {
        mat.color.copy(accentCol);
        applyStylizedPbrToMaterial(mat, accentPbrKind, { preserveExistingMap: true });
        return mat;
      }

      // 8. Outfit Primary / Executive Suit / Reporter Blazer
      if (
        matNameLower.includes('mat_outfit_primary') ||
        matNameLower.includes('mat_suit_executive') ||
        matNameLower.includes('mat_blazer_reporter')
      ) {
        mat.color.copy(outfitPrimaryCol);
        if (!hasNativeMap) {
          mat.map = getCoachSuitDetailTexture(accentHex);
          mat.needsUpdate = true;
        }
        applyStylizedPbrToMaterial(mat, primaryOutfitPbrKind, { preserveExistingMap: true });
        return mat;
      }

      // 9. Named secondary fabrics, shoes, shirts, metals
      const secondaryKind = resolveSecondaryPbrKind(objNameLower, matNameLower, parentNameLower);
      if (secondaryKind) {
        if (secondaryKind === 'tie') {
          mat.color.copy(accentCol);
        } else if (secondaryKind === 'suit' && !hasNativeMap && (matNameLower.includes('mat_suit') || matNameLower.includes('mat_blazer'))) {
          mat.color.copy(outfitPrimaryCol);
          mat.map = getCoachSuitDetailTexture(accentHex);
          mat.needsUpdate = true;
        }
        applyStylizedPbrToMaterial(mat, secondaryKind, { preserveExistingMap: true });
        return mat;
      }

      // 10. Backward-compatibility fallback for older coach_3d.glb naming
      const combined = `${objNameLower} ${matNameLower}`;
      if (combined.includes('skin') || combined.includes('face') || combined.includes('head')) {
        if (!hasNativeMap) {
          mat.map = getHeroSkinDetailTexture();
          mat.color.copy(skinCol);
          mat.needsUpdate = true;
        }
        applyStylizedPbrToMaterial(mat, 'skin', { preserveExistingMap: true });
      } else if (combined.includes('hair')) {
        if (!hasNativeMap) {
          mat.map = getStylizedHairDetailTexture();
          mat.needsUpdate = true;
        }
        mat.color.copy(hairCol);
        applyStylizedPbrToMaterial(mat, 'hair', { preserveExistingMap: true });
      } else if (combined.includes('beard')) {
        if (!hasNativeMap) {
          mat.map = getStylizedHairDetailTexture();
          mat.needsUpdate = true;
        }
        mat.color.copy(hairCol);
        applyStylizedPbrToMaterial(mat, 'beard', { preserveExistingMap: true });
      } else if (combined.includes('accent') || combined.includes('trim')) {
        mat.color.copy(accentCol);
        applyStylizedPbrToMaterial(mat, accentPbrKind, { preserveExistingMap: true });
      } else if (combined.includes('torso') || combined.includes('outfit')) {
        if (!hasNativeMap) {
          mat.map = getCoachSuitDetailTexture(accentHex);
          mat.color.copy(outfitPrimaryCol);
          mat.needsUpdate = true;
        }
        applyStylizedPbrToMaterial(mat, primaryOutfitPbrKind, { preserveExistingMap: true });
      }
      return mat;
    });
    if (replacedMaterial) {
      obj.material = Array.isArray(obj.material) ? updatedMaterials : updatedMaterials[0];
    }
  });

  // Procedural Low Poly 3D Glasses attached to Head_Rig (reused across updates)
  if (headRigNode) {
    const glassesRoot = ensureLowPolyGlassesGroup(headRigNode);
    const execGroup = glassesRoot.getObjectByName('Glasses_Executivo');
    const sportGroup = glassesRoot.getObjectByName('Glasses_Esportivo');

    if (style.glasses === 'nenhum') {
      glassesRoot.visible = false;
    } else {
      glassesRoot.visible = true;
      if (execGroup) execGroup.visible = style.glasses === 'executivo';
      if (sportGroup) sportGroup.visible = style.glasses === 'esportivo';
    }
  }
}

// Player 3D appearance types & options are imported from ./stageAppearance and re-exported above.

const FEMALE_REPORTER_FIRST_NAMES = new Set([
  'carla', 'ana', 'mariana', 'fernanda', 'patricia', 'camila', 'juliana',
  'beatriz', 'luciana', 'renata', 'gabriela', 'sofia', 'paula', 'leticia',
  'amanda', 'larissa', 'bruna', 'aline', 'claudia', 'debora', 'helena',
  'isabela', 'luisa', 'natalia', 'raquel', 'vanessa', 'bianca', 'clara',
  'daniela', 'eduarda', 'flavia', 'isadora', 'julia', 'laura', 'marina',
  'priscila', 'roberta', 'sabrina', 'tatiana', 'vitoria',
]);

function isFemaleInterlocutorSeed(seed?: string | number): boolean {
  if (typeof seed !== 'string' || !seed.trim()) return false;
  const first = seed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .split(/[\s_-]+/)[0];
  return FEMALE_REPORTER_FIRST_NAMES.has(first);
}

const HAIR_FALLBACK_CHAIN: Record<string, readonly string[]> = {
  degrade_fade: ['hair_degrade_fade', 'hair_curto'],
  topete: ['hair_topete', 'hair_moicano', 'hair_curto'],
  dreads: ['hair_dreads', 'hair_afro', 'hair_preso', 'hair_curto'],
  trancas: ['hair_trancas', 'hair_preso', 'hair_afro', 'hair_curto'],
  afro: ['hair_afro', 'hair_ondulado', 'hair_curto'],
  mullet: ['hair_mullet', 'hair_ondulado', 'hair_curto'],
  longo_faixa: ['hair_longo_faixa', 'hair_preso', 'hair_ondulado', 'hair_curto'],
  ondulado: ['hair_ondulado', 'hair_curto'],
  moicano: ['hair_moicano', 'hair_curto'],
  preso: ['hair_preso', 'hair_curto'],
  curto: ['hair_curto'],
};

function resolveAvailableHairVariant(
  requestedHair: string,
  availableHairNames: Set<string>,
): string | null {
  if (!requestedHair || requestedHair === 'calvo') return null;
  const direct = `hair_${requestedHair.toLowerCase()}`;
  if (availableHairNames.has(direct)) return direct;

  const chain = HAIR_FALLBACK_CHAIN[requestedHair.toLowerCase()];
  if (chain) {
    for (const candidate of chain) {
      if (availableHairNames.has(candidate)) return candidate;
    }
  }
  if (availableHairNames.has('hair_curto')) return 'hair_curto';
  const firstAvailable = availableHairNames.values().next().value;
  return typeof firstAvailable === 'string' ? firstAvailable : null;
}

function resolveAvailableBeardVariant(
  requestedBeard: string,
  availableBeardNames: Set<string>,
): string | null {
  if (!requestedBeard || requestedBeard === 'nenhuma') return null;
  const direct = `beard_${requestedBeard.toLowerCase()}`;
  if (availableBeardNames.has(direct)) return direct;
  if (requestedBeard.toLowerCase() === 'por_fazer' && availableBeardNames.has('beard_curta')) {
    return 'beard_curta';
  }
  return null;
}

function getSkinTattooRegion(objNameLower: string): TattooRegion | null {
  if (matchesNamedVariant(objNameLower, 'skin_arm_l')) return 'arm_l';
  if (matchesNamedVariant(objNameLower, 'skin_arm_r')) return 'arm_r';
  if (matchesNamedVariant(objNameLower, 'skin_neck')) return 'neck';
  return null;
}

// Goalkeeper kit color solver moved to ./stageAppearance.ts and re-exported above.

/**
 * Applies club colors, modular hair/beard/gloves/armband visibility and appearance tints
 * to the loaded interlocutor GLB (reporter_3d.glb, president_3d.glb, player_3d.glb).
 */
function applyInterlocutorAppearanceToGltf(
  model: THREE.Object3D,
  role: 'president' | 'reporter' | 'player',
  style: ResolvedCharacterStyle,
  clubPrimary: string,
  options?: Player3DAppearanceOptions,
) {
  const isGoalkeeper = role === 'player' && Boolean(options?.isGoalkeeper);
  const isCaptain = role === 'player' && Boolean(options?.isCaptain);
  const gkKit = isGoalkeeper ? resolveGoalkeeperKitColors(clubPrimary) : null;

  const clubCol = new THREE.Color(clubPrimary || '#1D4ED8');
  const jerseyPrimaryCol = gkKit ? new THREE.Color(gkKit.primary) : clubCol.clone();
  const jerseySecondaryCol = gkKit
    ? new THREE.Color(gkKit.secondary)
    : new THREE.Color(options?.clubSecondary || '#FFFFFF');
  const shortsCol = gkKit
    ? new THREE.Color(gkKit.shorts)
    : jerseySecondaryCol.clone().lerp(new THREE.Color('#0F172A'), 0.25);
  const armbandCol = new THREE.Color('#FACC15');
  const glovesCol = gkKit
    ? new THREE.Color(gkKit.secondary).lerp(new THREE.Color('#F8FAFC'), 0.55)
    : new THREE.Color('#F8FAFC');

  const skinCol = new THREE.Color(style.skinHex);
  const lipCol = computeLipColor(style.skinHex);
  const hairCol = new THREE.Color(style.hairColor);
  const browCol = computeBrowColor(style.hairColor);
  const eyeCol = new THREE.Color(style.eyeColor);

  // Detect modular hair & beard variants available on player_3d.glb (backward-compatible with Hair_Player)
  const availableHairNames = new Set<string>();
  const availableBeardNames = new Set<string>();
  if (role === 'player') {
    model.traverse((obj) => {
      const n = (obj.name || '').toLowerCase();
      if (n.startsWith('hair_') && !matchesNamedVariant(n, 'hair_player')) {
        const baseName = n.split('.')[0];
        availableHairNames.add(baseName);
      } else if (n.startsWith('beard_')) {
        const baseName = n.split('.')[0];
        availableBeardNames.add(baseName);
      }
    });

    // Subtle body build + shoulderWidth + heightScale scaling (preserve __baseScale so repeated player swaps never accumulate)
    const bodyScaleX =
      style.bodyType === 'forte' ? 1.05 : style.bodyType === 'atletico' ? 0.97 : 1.0;
    const heightScale = clampRange(options?.heightScale, 0.92, 1.1, 1.0);
    const baseScale =
      typeof model.userData.__baseScale === 'number'
        ? (model.userData.__baseScale as number)
        : model.scale.y || 1;
    model.scale.set(
      baseScale * bodyScaleX * style.shoulderWidth,
      baseScale * heightScale,
      baseScale,
    );
  }

  const hasModularHair = availableHairNames.size > 0;
  const requestedHair = String(options?.hairStyleOverride ?? style.hairStyle ?? 'curto');
  const expectedHair =
    role === 'player'
      ? resolveAvailableHairVariant(requestedHair, availableHairNames)
      : requestedHair === 'calvo'
        ? null
        : `hair_${requestedHair}`;

  const requestedBeard = String(options?.beardStyleOverride ?? style.beardStyle ?? 'nenhuma');
  const expectedBeard =
    role === 'player'
      ? resolveAvailableBeardVariant(requestedBeard, availableBeardNames)
      : requestedBeard === 'nenhuma'
        ? null
        : `beard_${requestedBeard}`;

  const effectiveFaceShape = options?.faceShapeOverride ?? style.faceShape;
  const faceScaleX =
    effectiveFaceShape === 'largo'
      ? 1.09
      : effectiveFaceShape === 'quadrado'
        ? 1.06
        : effectiveFaceShape === 'afilado'
          ? 0.93
          : 1.0;
  const faceScaleZ =
    effectiveFaceShape === 'largo'
      ? 1.05
      : effectiveFaceShape === 'quadrado'
        ? 1.03
        : effectiveFaceShape === 'afilado'
          ? 0.96
          : 1.0;

  const tattooStyle = options?.tattooStyle ?? 'nenhuma';
  const tattooSeed =
    typeof options?.tattooSeed === 'number' && Number.isFinite(options.tattooSeed)
      ? options.tattooSeed
      : 1;

  model.traverse((obj) => {
    const objNameLower = (obj.name || '').toLowerCase();

    if (role === 'reporter' && objNameLower.startsWith('hair_')) {
      const wantFemale = isFemaleInterlocutorSeed(options?.interlocutorSeed);
      if (matchesNamedVariant(objNameLower, 'hair_feminino')) {
        obj.visible = wantFemale;
      } else if (matchesNamedVariant(objNameLower, 'hair_masculino')) {
        obj.visible = !wantFemale;
      }
    }

    if (role === 'player') {
      // Face shape + proportion scaling on Head_Rig
      if (objNameLower === 'head_rig' || objNameLower.startsWith('head_rig.')) {
        if (!(obj.userData.__baseScale instanceof THREE.Vector3)) {
          obj.userData.__baseScale = obj.scale.clone();
        }
        const headBase = obj.userData.__baseScale as THREE.Vector3;
        const clampedFaceW = THREE.MathUtils.clamp(faceScaleX * style.faceWidth, 0.96, 1.05);
        const clampedHeadH = THREE.MathUtils.clamp(style.headHeight, 0.94, 1.02);
        const clampedFaceZ = THREE.MathUtils.clamp(faceScaleZ, 0.96, 1.04);
        obj.scale.set(
          headBase.x * clampedFaceW,
          headBase.y * clampedHeadH,
          headBase.z * clampedFaceZ,
        );
        obj.userData.__humanizedScaleX = 1.0;
        obj.userData.__humanizedScaleY = 1.0;
        obj.userData.__humanizedScaleZ = 1.0;
      }

      // Modular hair visibility toggle (all 12 styles + fallback to Hair_curto / Hair_Player)
      if (objNameLower.startsWith('hair_')) {
        if (matchesNamedVariant(objNameLower, 'hair_player')) {
          obj.visible = !hasModularHair && requestedHair !== 'calvo';
        } else {
          obj.visible =
            expectedHair !== null && matchesNamedVariant(objNameLower, expectedHair);
        }
      }

      // Modular beard visibility toggle (nenhuma, por_fazer, curta, cheia, cavanhaque)
      if (objNameLower.startsWith('beard_')) {
        obj.visible =
          expectedBeard !== null && matchesNamedVariant(objNameLower, expectedBeard);
      }

      // Goalkeeper gloves visibility toggle (GK_Gloves)
      if (
        matchesNamedVariant(objNameLower, 'gk_gloves') ||
        objNameLower.startsWith('gloves_')
      ) {
        obj.visible = isGoalkeeper;
      }

      // Captain armband visibility toggle (Captain_Armband)
      if (
        matchesNamedVariant(objNameLower, 'captain_armband') ||
        objNameLower === 'armband'
      ) {
        obj.visible = isCaptain;
      }
    }

    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const parentNameLower = getParentNameLower(obj);

    // Ensure valid UVs BEFORE applying stylized PBR maps (fixes meshes without UV in player/president/reporter GLBs)
    const rawMatsForUv = Array.isArray(obj.material) ? obj.material : [obj.material];
    const isIrisMesh =
      objNameLower.includes('iris') ||
      parentNameLower.includes('iris') ||
      rawMatsForUv.some(
        (m) =>
          m instanceof THREE.MeshStandardMaterial &&
          ((m.name || '').toLowerCase().includes('mat_iris') ||
            (m.name || '').toLowerCase().includes('iris')),
      );
    const isHeadSkinMesh =
      objNameLower === 'skin_head' || objNameLower.startsWith('skin_head.');
    ensureStylizedUVs(
      obj.geometry,
      isIrisMesh || isHeadSkinMesh
        ? 'planar_front'
        : resolveMeshUvMode(objNameLower, parentNameLower),
    );

    // Procedural tattoos on Skin_Arm_L, Skin_Arm_R, and Skin_Neck (clone material only when needed)
    const tattooRegion = role === 'player' ? getSkinTattooRegion(objNameLower) : null;
    if (tattooRegion) {
      const tattooTex = getOrCreateTattooTexture(
        style.skinHex,
        tattooRegion,
        tattooStyle,
        tattooSeed,
      );

      const rawMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = rawMats.map((rawMat) => {
        if (!(rawMat instanceof THREE.MeshStandardMaterial)) return rawMat;
        let targetMat = rawMat;
        if (tattooTex && !rawMat.userData.__isTattooCloned) {
          targetMat = rawMat.clone();
          targetMat.userData.__isTattooCloned = true;
        }
        if (tattooTex) {
          targetMat.map = tattooTex;
          targetMat.color.set('#FFFFFF');
        } else {
          targetMat.map = getHeroSkinDetailTexture();
          targetMat.color.copy(skinCol);
        }
        targetMat.needsUpdate = true;
        applyStylizedPbrToMaterial(targetMat, 'skin', { preserveExistingMap: true });
        return targetMat;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
      return;
    }

    const suitAccentHex = role === 'reporter' ? '#94A3B8' : clubPrimary || '#1D4ED8';
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of materials) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      const matNameLower = (mat.name || '').toLowerCase();
      const combined = `${objNameLower} ${matNameLower}`;
      const hasNativeMap = Boolean(mat.map) && !isCachedStylizedTexture(mat.map);

      if (
        role === 'player' &&
        (matNameLower.includes('mat_jersey_primary') ||
          matNameLower.includes('jersey_primary') ||
          matNameLower.includes('mat_outfit_primary'))
      ) {
        const primaryHex = gkKit ? gkKit.primary : clubPrimary || '#1D4ED8';
        const secondaryHex = gkKit ? gkKit.secondary : options?.clubSecondary || '#FFFFFF';
        if (!hasNativeMap) {
          const pattern = isGoalkeeper
            ? 'solid_trim'
            : resolveHeroJerseyPattern(options?.clubHint);
          const clubCode = options?.clubHint?.shortName || options?.clubHint?.name;
          mat.map = getHeroJerseyAlbedoTexture(
            primaryHex,
            secondaryHex,
            pattern,
            clubCode,
            options?.shirtNumber,
          );
          mat.color.set('#FFFFFF');
        } else {
          mat.color.copy(jerseyPrimaryCol);
        }
        applyStylizedPbrToMaterial(mat, 'jersey', { preserveExistingMap: true });
        const heroJerseyPbr = getHeroJerseyPbrMaps();
        mat.bumpMap = heroJerseyPbr.bumpMap;
        mat.bumpScale = 0.018;
        mat.roughnessMap = heroJerseyPbr.roughnessMap;
        mat.roughness = 1.0;
        if (options?.clothUniforms) {
          attachClothMotionShader(mat, options.clothUniforms, {
            minY: 0.77,
            maxY: 1.24,
            swayStrength: 0.012,
            rippleStrength: 0.0028,
          });
        }
        mat.needsUpdate = true;
      } else if (
        role === 'player' &&
        (matNameLower.includes('mat_jersey_secondary') ||
          matNameLower.includes('jersey_secondary'))
      ) {
        mat.color.copy(jerseySecondaryCol);
        applyStylizedPbrToMaterial(mat, 'jersey', { preserveExistingMap: true });
      } else if (
        role === 'player' &&
        (matNameLower.includes('mat_shorts') || objNameLower.startsWith('shorts_'))
      ) {
        const secondaryHex = gkKit ? gkKit.secondary : options?.clubSecondary || '#FFFFFF';
        if (!hasNativeMap) {
          mat.map = getHeroShortsDetailTexture(options?.shirtNumber, secondaryHex);
        }
        mat.color.copy(shortsCol);
        applyStylizedPbrToMaterial(mat, 'shorts', { preserveExistingMap: true });
        if (options?.clothUniforms) {
          attachClothMotionShader(mat, options.clothUniforms, {
            minY: 0.53,
            maxY: 0.78,
            swayStrength: 0.006,
            rippleStrength: 0.0018,
          });
        }
      } else if (
        role === 'player' &&
        (matNameLower.includes('mat_socks') || objNameLower.startsWith('socks_') || combined.includes('sock'))
      ) {
        const secondaryHex = gkKit ? gkKit.secondary : options?.clubSecondary || '#FFFFFF';
        if (!hasNativeMap) {
          mat.map = getHeroSocksDetailTexture(secondaryHex);
        }
        applyStylizedPbrToMaterial(mat, 'socks', { preserveExistingMap: true });
      } else if (
        role === 'player' &&
        (matNameLower.includes('mat_boots') ||
          objNameLower.startsWith('boots_') ||
          combined.includes('boot'))
      ) {
        const bootPrimary = gkKit ? '#181C26' : '#1A1F2B';
        const bootSecondary = gkKit ? gkKit.primary : clubPrimary || '#F59E0B';
        if (!hasNativeMap) {
          mat.map = getHeroBootAlbedoTexture(bootPrimary, bootSecondary);
          mat.color.set('#FFFFFF');
        }
        applyStylizedPbrToMaterial(mat, 'leather', { preserveExistingMap: true });
        const heroBootPbr = getHeroBootPbrMaps();
        mat.bumpMap = heroBootPbr.bumpMap;
        mat.bumpScale = 0.018;
        mat.roughnessMap = heroBootPbr.roughnessMap;
        mat.roughness = 1.0;
        mat.needsUpdate = true;
      } else if (
        role === 'player' &&
        (matNameLower.includes('mat_armband') ||
          matchesNamedVariant(objNameLower, 'captain_armband'))
      ) {
        mat.color.copy(armbandCol);
        applyStylizedPbrToMaterial(mat, 'jersey', { preserveExistingMap: true });
      } else if (
        role === 'player' &&
        (matNameLower.includes('mat_gloves') ||
          matchesNamedVariant(objNameLower, 'gk_gloves'))
      ) {
        mat.color.copy(glovesCol);
        applyStylizedPbrToMaterial(mat, 'gloves', { preserveExistingMap: true });
      } else if (
        role !== 'player' &&
        (matNameLower.includes('mat_outfit_primary') ||
          matNameLower.includes('mat_suit_executive') ||
          matNameLower.includes('mat_blazer_reporter'))
      ) {
        if (!hasNativeMap) {
          mat.map = getCoachSuitDetailTexture(suitAccentHex);
          mat.needsUpdate = true;
        }
        applyStylizedPbrToMaterial(mat, 'suit', { preserveExistingMap: true });
      } else if (
        role !== 'reporter' &&
        (matNameLower.includes('mat_accent') || matNameLower.includes('tie'))
      ) {
        mat.color.copy(clubCol);
        applyStylizedPbrToMaterial(mat, 'tie', { preserveExistingMap: true });
      } else if (
        matNameLower.includes('mat_pupil') ||
        matNameLower.includes('pupil') ||
        objNameLower.includes('pupil')
      ) {
        applyStylizedPbrToMaterial(mat, 'eye_pupil', { preserveExistingMap: true });
      } else if (
        matNameLower.includes('mat_iris') ||
        matNameLower.includes('iris') ||
        objNameLower.startsWith('iris_') ||
        parentNameLower.startsWith('iris_')
      ) {
        ensureStylizedUVs(obj.geometry, 'planar_front');
        if (!hasNativeMap) {
          mat.map = getStylizedIrisTexture(style.eyeColor);
          mat.color.set('#FFFFFF');
          mat.needsUpdate = true;
        } else {
          mat.color.copy(eyeCol);
        }
        applyStylizedPbrToMaterial(mat, 'eye_iris', { preserveExistingMap: true });
      } else if (
        matNameLower.includes('mat_sclera') ||
        matNameLower.includes('sclera') ||
        objNameLower.includes('sclera')
      ) {
        applyStylizedPbrToMaterial(mat, 'eye_sclera', { preserveExistingMap: true });
      } else if (
        matNameLower.includes('mat_lip') ||
        matNameLower.includes('lip') ||
        objNameLower.startsWith('mouth_') ||
        objNameLower.includes('mouth') ||
        parentNameLower.startsWith('mouth_')
      ) {
        mat.color.copy(lipCol);
        applyStylizedPbrToMaterial(mat, 'lip', { preserveExistingMap: true });
      } else if (
        matNameLower.includes('mat_brow') ||
        matNameLower.includes('brow') ||
        objNameLower.includes('brow') ||
        parentNameLower.includes('brow')
      ) {
        mat.color.copy(browCol);
        applyStylizedPbrToMaterial(mat, 'eyebrow', { preserveExistingMap: true });
      } else if (
        matNameLower.includes('mat_skin') ||
        objNameLower.startsWith('skin_') ||
        parentNameLower.startsWith('skin_') ||
        (!hasNativeMap && (combined.includes('skin') || combined.includes('face') || combined.includes('head')))
      ) {
        if (!mat.map || isCachedStylizedTexture(mat.map)) {
          mat.map = isHeadSkinMesh
            ? getHandPaintedHeroFaceTexture()
            : getHeroSkinDetailTexture();
          mat.needsUpdate = true;
        }
        mat.color.copy(skinCol);
        applyStylizedPbrToMaterial(mat, 'skin', { preserveExistingMap: true });
      } else if (
        matNameLower.includes('mat_beard') ||
        objNameLower.startsWith('beard_') ||
        parentNameLower.startsWith('beard_') ||
        combined.includes('beard')
      ) {
        if (!hasNativeMap) {
          mat.map = getStylizedHairDetailTexture();
          mat.needsUpdate = true;
        }
        mat.color.copy(hairCol);
        applyStylizedPbrToMaterial(mat, 'beard', { preserveExistingMap: true });
      } else if (
        matNameLower.includes('mat_hair') ||
        objNameLower.startsWith('hair_') ||
        parentNameLower.startsWith('hair_') ||
        combined.includes('hair')
      ) {
        if (!hasNativeMap) {
          mat.map = getStylizedHairDetailTexture();
          mat.needsUpdate = true;
        }
        mat.color.copy(hairCol);
        applyStylizedPbrToMaterial(mat, 'hair', { preserveExistingMap: true });
      } else {
        const secondaryKind = resolveSecondaryPbrKind(objNameLower, matNameLower, parentNameLower);
        if (secondaryKind) {
          if (
            role !== 'player' &&
            secondaryKind === 'suit' &&
            !hasNativeMap &&
            (matNameLower.includes('mat_suit') || matNameLower.includes('mat_blazer'))
          ) {
            mat.map = getCoachSuitDetailTexture(suitAccentHex);
            mat.needsUpdate = true;
          }
          applyStylizedPbrToMaterial(mat, secondaryKind, { preserveExistingMap: true });
        }
      }
    }
  });
}

/**
 * Shared modular appearance applier for player_3d.glb used across SquadView (Player3DPreview)
 * and PressConference3DStage (signing presentation & farewell scenes).
 */
export function applyPlayerAppearanceToGltf(
  model: THREE.Object3D,
  style: ResolvedCharacterStyle,
  clubPrimary: string,
  options?: Player3DAppearanceOptions,
) {
  applyInterlocutorAppearanceToGltf(model, 'player', style, clubPrimary, options);
  const gkKit = options?.isGoalkeeper ? resolveGoalkeeperKitColors(clubPrimary) : null;
  const jerseyHex = gkKit ? gkKit.primary : clubPrimary || '#1D4ED8';
  const secondaryHex = gkKit ? gkKit.secondary : options?.clubSecondary || '#FFFFFF';
  const shortsHex = gkKit ? gkKit.shorts : options?.clubSecondary || '#FFFFFF';
  const clubCode = options?.clubHint?.shortName || options?.clubHint?.name;
  attachHeroShirtNumberDecals(
    model,
    options?.shirtNumber,
    jerseyHex,
    shortsHex,
    secondaryHex,
    clubCode,
  );
  // Apply 3-pillar stylized low-poly pipeline:
  // 1) Selective crease-angle smooth normals (28-46° per region, preserving hard edges on jaw/nose/collar)
  // 2) Vertex-color vertical gradients & 3-tone per-face hair/beard volume
  // 3) Age-driven subtle veteran silvering (33+)
  applyThreePillarStylizedLook(model, {
    playerAge: options?.playerAge,
    heightCm: options?.heightCm,
    weightKg: options?.weightKg,
    position: options?.position,
  });
  if (options?.humanizedTestMode !== undefined) {
    model.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.userData.__humanizedActive = false;
        }
      }
    });
    applyHumanizedTestMode(model, options.humanizedTestMode);
  }
}

export function disposeObject3D(root: THREE.Object3D) {
  const safeDisposeTexture = (tex: THREE.Texture | null | undefined) => {
    if (!tex) return;
    if (tex.userData?.__cachedTattooTexture) return;
    if (isCachedStylizedTexture(tex)) return;
    tex.dispose();
  };

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        safeDisposeTexture(std.map);
        safeDisposeTexture(std.roughnessMap);
        safeDisposeTexture(std.bumpMap);
        safeDisposeTexture(std.normalMap);
        safeDisposeTexture(std.emissiveMap);
        safeDisposeTexture(std.aoMap);
        safeDisposeTexture(std.metalnessMap);
        safeDisposeTexture(std.alphaMap);
        safeDisposeTexture(std.lightMap);
        m.dispose();
      }
    }
  });
}

interface RiggedAnimationController {
  mixer: THREE.AnimationMixer;
  hasClip: (cue: StageActionCue) => boolean;
  hasAnyClip: () => boolean;
  playCue: (cue: StageActionCue, options?: { isSpeaking?: boolean; fadeDuration?: number }) => boolean;
  update: (delta: number) => void;
  dispose: () => void;
}

function findMatchingAnimationClip(
  clips: readonly THREE.AnimationClip[],
  targetNames: readonly string[],
): THREE.AnimationClip | null {
  if (!clips || clips.length === 0) return null;
  for (const target of targetNames) {
    const t = target.toLowerCase();
    const exact = clips.find((c) => {
      const n = (c.name || '').toLowerCase();
      return n === t || n.endsWith(`|${t}`) || n.endsWith(`/${t}`) || n.endsWith(`.${t}`);
    });
    if (exact) return exact;
  }
  for (const target of targetNames) {
    const t = target.toLowerCase();
    const partial = clips.find((c) => (c.name || '').toLowerCase().includes(t));
    if (partial) return partial;
  }
  return null;
}

function createRiggedAnimationController(
  model: THREE.Object3D,
  clips: readonly THREE.AnimationClip[],
): RiggedAnimationController | null {
  if (!clips || clips.length === 0) return null;

  const mixer = new THREE.AnimationMixer(model);

  const clipMap: Record<StageActionCue, THREE.AnimationClip | null> = {
    enter: findMatchingAnimationClip(clips, ['Walk_Enter', 'walk_enter', 'enter', 'walk']),
    talk: findMatchingAnimationClip(clips, ['Sit_Talk', 'sit_talk', 'talk']),
    idle: findMatchingAnimationClip(clips, ['Idle_Breathing', 'idle_breathing', 'idle']),
    sign: findMatchingAnimationClip(clips, ['Sign_Contract', 'sign_contract', 'sign']),
    nod: findMatchingAnimationClip(clips, ['React_Nod', 'react_nod', 'nod']),
  };

  const fallbackLoopClip = clipMap.idle ?? clipMap.talk ?? clips[0] ?? null;

  let currentAction: THREE.AnimationAction | null = null;
  let pendingNextLoop: { isSpeaking: boolean; fadeDuration: number } | null = null;

  const transitionToAction = (
    clip: THREE.AnimationClip,
    loopMode: THREE.AnimationActionLoopStyles,
    fadeDuration: number,
    clampWhenFinished = false,
  ): THREE.AnimationAction => {
    const nextAction = mixer.clipAction(clip);
    nextAction.reset();
    nextAction.setLoop(loopMode, loopMode === THREE.LoopOnce ? 1 : Infinity);
    nextAction.clampWhenFinished = clampWhenFinished;
    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (currentAction && currentAction !== nextAction) {
      currentAction.crossFadeTo(nextAction, Math.max(0.05, fadeDuration), false);
    }
    currentAction = nextAction;
    return nextAction;
  };

  const playBaseLoop = (isSpeaking: boolean, fadeDuration: number): boolean => {
    const loopClip = isSpeaking
      ? (clipMap.talk ?? clipMap.idle ?? fallbackLoopClip)
      : (clipMap.idle ?? clipMap.talk ?? fallbackLoopClip);
    if (!loopClip) return false;
    pendingNextLoop = null;
    transitionToAction(loopClip, THREE.LoopRepeat, fadeDuration, false);
    return true;
  };

  const onFinished = (e: { action: THREE.AnimationAction }) => {
    if (!pendingNextLoop) return;
    if (currentAction && e.action !== currentAction) return;
    const next = pendingNextLoop;
    pendingNextLoop = null;
    playBaseLoop(next.isSpeaking, next.fadeDuration);
  };

  mixer.addEventListener('finished', onFinished);

  const playCue = (
    cue: StageActionCue,
    options?: { isSpeaking?: boolean; fadeDuration?: number },
  ): boolean => {
    const isSpeaking = Boolean(options?.isSpeaking);
    const fadeDuration = options?.fadeDuration ?? 0.32;

    if (cue === 'enter') {
      if (clipMap.enter) {
        pendingNextLoop = { isSpeaking, fadeDuration: 0.35 };
        transitionToAction(clipMap.enter, THREE.LoopOnce, 0.2, true);
        return true;
      }
      return playBaseLoop(isSpeaking, fadeDuration);
    }

    if (cue === 'sign') {
      if (clipMap.sign) {
        pendingNextLoop = { isSpeaking, fadeDuration: 0.35 };
        transitionToAction(clipMap.sign, THREE.LoopOnce, 0.26, true);
        return true;
      }
      return false;
    }

    if (cue === 'nod') {
      if (clipMap.nod) {
        pendingNextLoop = { isSpeaking, fadeDuration: 0.28 };
        transitionToAction(clipMap.nod, THREE.LoopOnce, 0.2, true);
        return true;
      }
      return false;
    }

    if (cue === 'talk') {
      return playBaseLoop(true, fadeDuration);
    }

    return playBaseLoop(false, fadeDuration);
  };

  return {
    mixer,
    hasClip: (cue) => Boolean(clipMap[cue]),
    hasAnyClip: () => Boolean(fallbackLoopClip || clipMap.enter || clipMap.sign || clipMap.nod),
    playCue,
    update: (delta) => {
      mixer.update(delta);
    },
    dispose: () => {
      pendingNextLoop = null;
      mixer.removeEventListener('finished', onFinished);
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
    },
  };
}

function findHeadRigNode(root: THREE.Object3D): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    const n = (obj.name || '').toLowerCase();
    if (n === 'head_rig' || n.startsWith('head_rig.')) {
      found = obj;
    }
  });
  return found;
}

export function PressConference3DStage({
  clubPrimary,
  clubSecondary = '#FFFFFF',
  clubShortName,
  clubName,
  sceneMode,
  actionCue,
  cameraShot,
  coachSeed = 12,
  coachAppearance,
  interlocutorSeed = 'reporter-default',
  interlocutorRole = 'reporter',
  speakerRole,
  interlocutorAppearance,
  triggerFlashKey,
  onWebGLError,
  className = '',
}: PressConference3DStageProps) {
  const effectiveInterlocutorRole = speakerRole ?? interlocutorRole ?? 'reporter';
  const effectiveActionCue: StageActionCue =
    actionCue ?? (sceneMode === 'signing' ? 'sign' : 'enter');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraShotRef = useRef<PressStageCameraShot>(cameraShot);
  const actionCueRef = useRef<StageActionCue>(effectiveActionCue);
  const cueStartedAtRef = useRef<number>(performance.now());
  const snapCameraRef = useRef<boolean>(true);
  const flashPulseRef = useRef<{ a: number; b: number }>({ a: 1.0, b: 0.65 });
  const onWebGLErrorRef = useRef(onWebGLError);
  onWebGLErrorRef.current = onWebGLError;

  const coachGltfModelRef = useRef<THREE.Object3D | null>(null);
  const coachAnimCtrlRef = useRef<RiggedAnimationController | null>(null);
  const interlocutorAnimCtrlRef = useRef<RiggedAnimationController | null>(null);
  const coachStyleRef = useRef<ResolvedCharacterStyle>(
    resolveCharacterStyle(coachSeed, coachAppearance),
  );

  const coachAppearanceKey = JSON.stringify(coachAppearance ?? null);
  const interlocutorAppearanceKey = JSON.stringify(interlocutorAppearance ?? null);

  const stableCoachAppearance = useMemo(
    () => (coachAppearance ? { ...coachAppearance } : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coachAppearanceKey],
  );
  const stableInterlocutorAppearance = useMemo(
    () => (interlocutorAppearance ? { ...interlocutorAppearance } : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [interlocutorAppearanceKey],
  );

  // Reactively re-sync coach_3d.glb whenever coachAppearance, coachSeed, or clubPrimary changes
  useEffect(() => {
    const resolved = resolveCharacterStyle(coachSeed, stableCoachAppearance);
    coachStyleRef.current = resolved;
    if (coachGltfModelRef.current) {
      applyCoachAppearanceToGltf(coachGltfModelRef.current, resolved, clubPrimary);
    }
  }, [coachSeed, stableCoachAppearance, clubPrimary]);

  // Update live camera target + trigger clean broadcast cut & photographer flashes
  useEffect(() => {
    cameraShotRef.current = cameraShot;
    snapCameraRef.current = true;
    flashPulseRef.current = { a: 1.0, b: 0.78 };

    const isCoachShot = cameraShot === 'coach';
    const cue = actionCueRef.current;
    if (cue === 'idle' || cue === 'talk') {
      coachAnimCtrlRef.current?.playCue(isCoachShot ? 'talk' : 'idle', {
        isSpeaking: isCoachShot,
      });
      interlocutorAnimCtrlRef.current?.playCue(!isCoachShot ? 'talk' : 'idle', {
        isSpeaking: !isCoachShot,
      });
    }
  }, [cameraShot, triggerFlashKey]);

  // Reactively dispatch rigged animation cues (Walk_Enter -> Sit_Talk / Sign_Contract / React_Nod)
  useEffect(() => {
    actionCueRef.current = effectiveActionCue;
    cueStartedAtRef.current = performance.now();

    const isCoachShot = cameraShotRef.current === 'coach';
    if (effectiveActionCue === 'sign' || effectiveActionCue === 'nod') {
      flashPulseRef.current = { a: 0.9, b: 0.6 };
      if (isCoachShot) {
        coachAnimCtrlRef.current?.playCue(effectiveActionCue, { isSpeaking: true });
      } else {
        interlocutorAnimCtrlRef.current?.playCue(effectiveActionCue, { isSpeaking: true });
      }
      return;
    }

    if (effectiveActionCue === 'enter') {
      coachAnimCtrlRef.current?.playCue('enter', { isSpeaking: isCoachShot });
      interlocutorAnimCtrlRef.current?.playCue('enter', { isSpeaking: !isCoachShot });
      return;
    }

    coachAnimCtrlRef.current?.playCue(isCoachShot ? effectiveActionCue : 'idle', {
      isSpeaking: isCoachShot && effectiveActionCue === 'talk',
    });
    interlocutorAnimCtrlRef.current?.playCue(!isCoachShot ? effectiveActionCue : 'idle', {
      isSpeaking: !isCoachShot && effectiveActionCue === 'talk',
    });
  }, [effectiveActionCue, triggerFlashKey]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!isWebGLAvailable()) {
      onWebGLErrorRef.current?.();
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      onWebGLErrorRef.current?.();
      return;
    }

    let disposed = false;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0F1311');
    scene.fog = new THREE.FogExp2('#0F1311', 0.058);
    const disposeEnv = applyStudioEnvironment(renderer, scene, {
      intensity: 0.52,
      exposure: 1.08,
    });

    const initialW = container.clientWidth || 1200;
    const initialH = container.clientHeight || 675;
    const camera = new THREE.PerspectiveCamera(36, initialW / Math.max(1, initialH), 0.1, 40);
    renderer.setSize(initialW, initialH, false);

    // Camera shot presets (PES 2021 Master League clean 2-shot broadcast framing)
    const COACH_CAM_POS = new THREE.Vector3(0.0, 1.36, 1.54);
    const COACH_CAM_TARGET = new THREE.Vector3(0.0, 1.25, -0.48);

    const SPEAKER_CAM_POS = new THREE.Vector3(-1.78, 1.38, 1.58);
    const SPEAKER_CAM_TARGET = new THREE.Vector3(-1.85, 1.25, -0.48);

    // Initialize camera at current shot
    const startPos = cameraShotRef.current === 'coach' ? COACH_CAM_POS : SPEAKER_CAM_POS;
    const startTarget = cameraShotRef.current === 'coach' ? COACH_CAM_TARGET : SPEAKER_CAM_TARGET;
    camera.position.copy(startPos);
    const currentLookAt = startTarget.clone();
    camera.lookAt(currentLookAt);

    // ================= 1. STUDIO LIGHTING (3-POINT + PHOTOGRAPHER FLASHES) =================
    const hemiLight = new THREE.HemisphereLight('#E4F0FF', '#1C1712', 0.72);
    scene.add(hemiLight);

    // Warm Key Light (top-front-left)
    const keyLight = new THREE.SpotLight('#FFF0D4', 46, 14, Math.PI / 3.1, 0.52, 1.35);
    keyLight.position.set(-1.35, 3.35, 2.55);
    keyLight.target.position.set(-0.25, 1.15, -0.45);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0006;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight, keyLight.target);

    // Club-Colored Rim Light (back-right sports broadcast separation)
    const clubRimColor = new THREE.Color(clubPrimary || '#1D4ED8').lerp(
      new THREE.Color('#FFFFFF'),
      0.24,
    );
    const rimLight = new THREE.SpotLight(clubRimColor, 34, 12, Math.PI / 2.8, 0.65, 1.3);
    rimLight.position.set(1.95, 2.7, -1.55);
    rimLight.target.position.set(0, 1.25, -0.45);
    scene.add(rimLight, rimLight.target);

    // Soft Cool Fill Light (front-right)
    const fillLight = new THREE.DirectionalLight('#93C5FD', 0.95);
    fillLight.position.set(2.4, 1.85, 2.1);
    scene.add(fillLight);

    // Photographer Flash Lights (subtle bursts on entrance & camera cuts)
    const flashLightA = new THREE.PointLight('#F4F9FF', 0, 12, 1.6);
    flashLightA.position.set(-2.3, 2.05, 2.2);
    scene.add(flashLightA);

    const flashLightB = new THREE.PointLight('#EAF4FF', 0, 12, 1.6);
    flashLightB.position.set(2.1, 1.9, 2.0);
    scene.add(flashLightB);

    // ================= 2. SPONSOR BACKDROP WALL + STUDIO ROOM =================
    const sponsorTex = createSponsorWallTexture(clubPrimary, clubSecondary, clubShortName);
    const wallMat = new THREE.MeshStandardMaterial({
      map: sponsorTex,
      roughness: 0.68,
      metalness: 0.05,
    });
    const sponsorWall = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 4.8), wallMat);
    sponsorWall.position.set(-0.4, 2.0, -1.85);
    sponsorWall.receiveShadow = true;
    scene.add(sponsorWall);

    // Subtle dark studio floor
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0A0F1A',
      roughness: 0.32,
      metalness: 0.12,
      envMapIntensity: 0.75,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0.5);
    floor.receiveShadow = true;
    scene.add(floor);

    // ================= 3. WARM HONEY-OAK PRESS DESK =================
    const deskGroup = new THREE.Group();
    const woodTex = createWoodDeskTexture();
    const woodTopMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.32,
      metalness: 0.06,
      envMapIntensity: 0.75,
    });
    const woodDarkMat = new THREE.MeshStandardMaterial({
      color: '#4B2B13',
      roughness: 0.56,
      metalness: 0.08,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(clubPrimary || '#1D4ED8'),
      roughness: 0.42,
      metalness: 0.25,
    });

    // Main tabletop
    const tabletop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.075, 0.92), woodTopMat);
    tabletop.position.set(-0.55, 0.76, 0.02);
    tabletop.castShadow = true;
    tabletop.receiveShadow = true;
    deskGroup.add(tabletop);

    // Front bevel highlight strip
    const bevel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.016, 0.02), woodTopMat);
    bevel.position.set(-0.55, 0.795, 0.482);
    deskGroup.add(bevel);

    // Desk front apron / modesty panel
    const apron = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.74, 0.08), woodDarkMat);
    apron.position.set(-0.55, 0.37, 0.4);
    apron.receiveShadow = true;
    deskGroup.add(apron);

    // Club-colored front accent strip on press desk
    const deskStripe = new THREE.Mesh(new THREE.BoxGeometry(5.46, 0.032, 0.088), trimMat);
    deskStripe.position.set(-0.55, 0.67, 0.402);
    deskGroup.add(deskStripe);

    // Subtle water glass on the desk (right side of coach)
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#DCEEFF',
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.45,
    });
    const waterGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.11, 16), glassMat);
    waterGlass.position.set(0.56, 0.855, 0.14);
    deskGroup.add(waterGlass);

    // Centered Gooseneck Microphone in front of the coach
    const coachMic = createGooseneckMic3D();
    coachMic.position.set(0.0, 0.798, 0.16);
    deskGroup.add(coachMic);

    // Second Gooseneck Microphone near the presenter/interlocutor seat
    const speakerMic = createGooseneckMic3D();
    speakerMic.position.set(-1.85, 0.798, 0.16);
    speakerMic.rotation.y = 0.08;
    deskGroup.add(speakerMic);

    scene.add(deskGroup);

    // ================= 4. COACH 3D CHARACTER (RIGGED GLB + PROCEDURAL FALLBACK) =================
    const coachAnchor = new THREE.Group();
    coachAnchor.position.set(0, 0, -0.5);
    scene.add(coachAnchor);

    let proceduralCoach: ProceduralCharacterRig | null = null;
    let coachAnimCtrl: RiggedAnimationController | null = null;
    let coachLifeCtrl: CharacterLifeController | null = null;
    let coachHeadNode: THREE.Object3D | null = null;
    let coachHeadBaseRot = new THREE.Euler();
    let coachGlbLoaded = false;

    const loader = new GLTFLoader();
    loader.load(
      '/assets/models/coach_3d.glb',
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const model = SkeletonUtils.clone(gltf.scene);
        normalizeGltfModel(model, 1.68);
        applyCoachAppearanceToGltf(model, coachStyleRef.current, clubPrimary);

        coachAnchor.add(model);
        coachGltfModelRef.current = model;
        coachGlbLoaded = true;
        coachLifeCtrl = createCharacterLifeController(model, {
          blinkEnabled: true,
          seed: hashSeed(`press-coach-${coachSeed}`),
        });
        coachHeadNode = findHeadRigNode(model);
        if (coachHeadNode) {
          coachHeadBaseRot = coachHeadNode.rotation.clone();
        }

        const ctrl = createRiggedAnimationController(model, gltf.animations ?? []);
        if (ctrl) {
          coachAnimCtrl = ctrl;
          coachAnimCtrlRef.current = ctrl;
          const isCoachShot = cameraShotRef.current === 'coach';
          ctrl.playCue(isCoachShot ? actionCueRef.current : 'enter', {
            isSpeaking: isCoachShot,
          });
        }
      },
      undefined,
      () => {
        if (disposed) return;
        // Fallback only when /assets/models/coach_3d.glb fails to load (e.g. 404)
        proceduralCoach = createStylizedCharacter3D(coachStyleRef.current, clubPrimary, {
          isSeatedAtDesk: true,
        });
        coachAnchor.add(proceduralCoach.root);
      },
    );

    // ================= 5. INTERLOCUTOR 3D CHARACTER (RIGGED GLB BY ROLE + FALLBACK) =================
    const interlocutorStyle = resolveCharacterStyle(
      interlocutorSeed,
      stableInterlocutorAppearance,
    );
    const interlocutorAccent =
      effectiveInterlocutorRole === 'reporter' ? '#334155' : clubPrimary;

    const interlocutorAnchor = new THREE.Group();
    interlocutorAnchor.position.set(-1.85, 0, -0.48);
    interlocutorAnchor.rotation.y = 0.08;
    scene.add(interlocutorAnchor);

    let proceduralInterlocutor: ProceduralCharacterRig | null = null;
    let interlocutorAnimCtrl: RiggedAnimationController | null = null;
    let interlocutorLifeCtrl: CharacterLifeController | null = null;
    let interlocutorHeadNode: THREE.Object3D | null = null;
    let interlocutorHeadBaseRot = new THREE.Euler();
    let interlocutorGlbLoaded = false;

    const interlocutorModelUrl = getInterlocutorModelUrl(effectiveInterlocutorRole);
    loader.load(
      interlocutorModelUrl,
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const model = SkeletonUtils.clone(gltf.scene);
        normalizeGltfModel(
          model,
          effectiveInterlocutorRole === 'reporter' ? 1.72 : 1.68,
        );
        applyInterlocutorAppearanceToGltf(
          model,
          effectiveInterlocutorRole,
          interlocutorStyle,
          clubPrimary,
          {
            clubSecondary,
            interlocutorSeed,
            clubHint: { name: clubName, shortName: clubShortName },
          },
        );

        interlocutorAnchor.add(model);
        interlocutorGlbLoaded = true;
        interlocutorLifeCtrl = createCharacterLifeController(model, {
          blinkEnabled: true,
          seed: hashSeed(`press-interlocutor-${interlocutorSeed}`),
        });
        interlocutorHeadNode = findHeadRigNode(model);
        if (interlocutorHeadNode) {
          interlocutorHeadBaseRot = interlocutorHeadNode.rotation.clone();
        }

        const ctrl = createRiggedAnimationController(model, gltf.animations ?? []);
        if (ctrl) {
          interlocutorAnimCtrl = ctrl;
          interlocutorAnimCtrlRef.current = ctrl;
          const isSpeakerShot = cameraShotRef.current !== 'coach';
          ctrl.playCue(isSpeakerShot ? actionCueRef.current : 'enter', {
            isSpeaking: isSpeakerShot,
          });
        }
      },
      undefined,
      () => {
        if (disposed) return;
        // Fallback only when role-specific GLB is unavailable (404)
        proceduralInterlocutor = createStylizedCharacter3D(
          interlocutorStyle,
          interlocutorAccent,
          {
            isSeatedAtDesk: effectiveInterlocutorRole !== 'reporter',
            holdingMic: effectiveInterlocutorRole === 'reporter',
          },
        );
        interlocutorAnchor.add(proceduralInterlocutor.root);
      },
    );

    // ================= 6. RESIZE OBSERVER =================
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.round(entry.contentRect.width));
        const h = Math.max(1, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    // ================= 7. ANIMATION LOOP =================
    let rafId = 0;
    const timer = new THREE.Timer();
    let elapsed = 0;

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      timer.update();
      const delta = Math.min(Math.max(0, timer.getDelta()), 0.05);
      elapsed += delta;

      // Clean 2-shot broadcast visibility: isolate active subject per camera cut (PES 2021 style)
      const isCoachShot = cameraShotRef.current === 'coach';
      coachAnchor.visible = isCoachShot;
      coachMic.visible = isCoachShot;
      interlocutorAnchor.visible = !isCoachShot;
      speakerMic.visible = !isCoachShot && effectiveInterlocutorRole !== 'reporter';

      // Camera target by shot
      const targetPos = isCoachShot ? COACH_CAM_POS : SPEAKER_CAM_POS;
      const targetLook = isCoachShot ? COACH_CAM_TARGET : SPEAKER_CAM_TARGET;

      // Subtle cinematic handheld drift
      const driftX = Math.sin(elapsed * 0.55) * 0.014;
      const driftY = Math.cos(elapsed * 0.42) * 0.01;

      if (snapCameraRef.current) {
        snapCameraRef.current = false;
        camera.position.set(targetPos.x + driftX, targetPos.y + driftY, targetPos.z);
        currentLookAt.copy(targetLook);
      } else {
        const lerpAlpha = 1 - Math.exp(-5.4 * delta);
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetPos.x + driftX, lerpAlpha);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetPos.y + driftY, lerpAlpha);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetPos.z, lerpAlpha);
        currentLookAt.lerp(targetLook, lerpAlpha);
      }
      camera.lookAt(currentLookAt);

      // Photographer camera flashes decay
      if (flashPulseRef.current.a > 0.005) {
        flashPulseRef.current.a *= Math.exp(-6.5 * delta);
        flashLightA.intensity = flashPulseRef.current.a * 48;
      } else {
        flashLightA.intensity = 0;
      }
      if (flashPulseRef.current.b > 0.005) {
        flashPulseRef.current.b *= Math.exp(-4.8 * delta);
        flashLightB.intensity =
          flashPulseRef.current.b > 0.45 ? 0 : flashPulseRef.current.b * 38;
      } else {
        flashLightB.intensity = 0;
      }

      // Update rigged GLB animation controllers & procedural character life (organic blink)
      if (coachAnimCtrl) {
        coachAnimCtrl.update(delta);
      }
      if (interlocutorAnimCtrl) {
        interlocutorAnimCtrl.update(delta);
      }
      if (coachLifeCtrl) {
        coachLifeCtrl.update(delta, elapsed);
      }
      if (interlocutorLifeCtrl) {
        interlocutorLifeCtrl.update(delta, elapsed);
      }

      // Smooth procedural fallback when a GLB lacks a specific clip (e.g. Sign_Contract / React_Nod / Idle)
      const currentCue = actionCueRef.current;
      const cueAgeSec = (performance.now() - cueStartedAtRef.current) / 1000;
      const lerpCue = 1 - Math.exp(-6.0 * delta);

      const computeProceduralCueMotion = (active: boolean) => {
        if (!active) return { pitch: 0, yaw: 0, leanX: 0, bobY: Math.sin(elapsed * 1.8) * 0.005 };
        if (currentCue === 'nod' && cueAgeSec < 1.35) {
          return {
            pitch: Math.sin(cueAgeSec * Math.PI * 3.0) * 0.14,
            yaw: 0,
            leanX: 0.03,
            bobY: Math.sin(elapsed * 2.0) * 0.006,
          };
        }
        if (currentCue === 'sign' && cueAgeSec < 2.2) {
          const env = Math.sin(Math.min(1, cueAgeSec / 1.4) * Math.PI);
          return {
            pitch: 0.16 * env,
            yaw: Math.sin(cueAgeSec * 9.0) * 0.025 * env,
            leanX: 0.08 * env,
            bobY: -0.012 * env,
          };
        }
        return {
          pitch: Math.sin(elapsed * 1.35) * 0.03,
          yaw: Math.sin(elapsed * 0.85) * 0.045,
          leanX: 0,
          bobY: Math.sin(elapsed * 1.9) * 0.006,
        };
      };

      if (coachGlbLoaded) {
        const needsCoachFallback =
          !coachAnimCtrl ||
          !coachAnimCtrl.hasAnyClip() ||
          ((currentCue === 'sign' || currentCue === 'nod') && !coachAnimCtrl.hasClip(currentCue));
        if (needsCoachFallback) {
          const m = computeProceduralCueMotion(isCoachShot);
          coachAnchor.position.y = THREE.MathUtils.lerp(coachAnchor.position.y, m.bobY, lerpCue);
          coachAnchor.rotation.x = THREE.MathUtils.lerp(coachAnchor.rotation.x, m.leanX, lerpCue);
          if (coachHeadNode) {
            coachHeadNode.rotation.x = THREE.MathUtils.lerp(
              coachHeadNode.rotation.x,
              coachHeadBaseRot.x + m.pitch,
              lerpCue,
            );
            coachHeadNode.rotation.y = THREE.MathUtils.lerp(
              coachHeadNode.rotation.y,
              coachHeadBaseRot.y + m.yaw,
              lerpCue,
            );
          }
        }
      }

      if (interlocutorGlbLoaded) {
        const needsInterlocutorFallback =
          !interlocutorAnimCtrl ||
          !interlocutorAnimCtrl.hasAnyClip() ||
          ((currentCue === 'sign' || currentCue === 'nod') &&
            !interlocutorAnimCtrl.hasClip(currentCue));
        if (needsInterlocutorFallback) {
          const m = computeProceduralCueMotion(!isCoachShot);
          interlocutorAnchor.position.y = THREE.MathUtils.lerp(
            interlocutorAnchor.position.y,
            m.bobY,
            lerpCue,
          );
          interlocutorAnchor.rotation.x = THREE.MathUtils.lerp(
            interlocutorAnchor.rotation.x,
            m.leanX,
            lerpCue,
          );
          if (interlocutorHeadNode) {
            interlocutorHeadNode.rotation.x = THREE.MathUtils.lerp(
              interlocutorHeadNode.rotation.x,
              interlocutorHeadBaseRot.x + m.pitch,
              lerpCue,
            );
            interlocutorHeadNode.rotation.y = THREE.MathUtils.lerp(
              interlocutorHeadNode.rotation.y,
              interlocutorHeadBaseRot.y + m.yaw,
              lerpCue,
            );
          }
        }
      }

      // Procedural fallback animations (only when GLB is unavailable)
      const blinkCycle = elapsed % 4.4;
      const blinkScale =
        blinkCycle > 4.24 && blinkCycle < 4.38
          ? Math.max(0.12, Math.abs(Math.cos(((blinkCycle - 4.24) / 0.14) * Math.PI)))
          : 1;

      if (!coachGlbLoaded && proceduralCoach) {
        proceduralCoach.torsoGroup.position.y = Math.sin(elapsed * 1.9) * 0.008;
        proceduralCoach.headGroup.rotation.y =
          Math.sin(elapsed * 0.85) * (isCoachShot ? 0.075 : 0.04);
        proceduralCoach.headGroup.rotation.x =
          Math.sin(elapsed * 1.35) * (isCoachShot ? 0.045 : 0.02);
        proceduralCoach.headGroup.rotation.z = Math.cos(elapsed * 0.62) * 0.022;
        proceduralCoach.leftEyeGroup.scale.y = blinkScale;
        proceduralCoach.rightEyeGroup.scale.y = blinkScale;

        if (isCoachShot) {
          const talkWave =
            0.55 +
            Math.abs(Math.sin(elapsed * 8.5)) * 0.95 +
            Math.abs(Math.sin(elapsed * 14.2)) * 0.55;
          proceduralCoach.mouthMesh.scale.y = talkWave;
        } else {
          proceduralCoach.mouthMesh.scale.y = THREE.MathUtils.lerp(
            proceduralCoach.mouthMesh.scale.y,
            0.9,
            0.15,
          );
        }
      }

      if (!interlocutorGlbLoaded && proceduralInterlocutor) {
        proceduralInterlocutor.torsoGroup.position.y = Math.sin(elapsed * 2.1 + 1.1) * 0.008;
        proceduralInterlocutor.headGroup.rotation.y =
          Math.sin(elapsed * 0.95 + 0.6) * (!isCoachShot ? 0.08 : 0.03);
        proceduralInterlocutor.headGroup.rotation.x =
          Math.sin(elapsed * 1.5 + 0.3) * (!isCoachShot ? 0.05 : 0.02);

        const speakerBlinkCycle = (elapsed + 1.9) % 4.8;
        const speakerBlinkScale =
          speakerBlinkCycle > 4.64 && speakerBlinkCycle < 4.78
            ? Math.max(0.12, Math.abs(Math.cos(((speakerBlinkCycle - 4.64) / 0.14) * Math.PI)))
            : 1;
        proceduralInterlocutor.leftEyeGroup.scale.y = speakerBlinkScale;
        proceduralInterlocutor.rightEyeGroup.scale.y = speakerBlinkScale;

        if (!isCoachShot) {
          const talkWave =
            0.55 +
            Math.abs(Math.sin(elapsed * 9.2 + 0.7)) * 1.0 +
            Math.abs(Math.sin(elapsed * 15.1)) * 0.5;
          proceduralInterlocutor.mouthMesh.scale.y = talkWave;
        } else {
          proceduralInterlocutor.mouthMesh.scale.y = THREE.MathUtils.lerp(
            proceduralInterlocutor.mouthMesh.scale.y,
            0.85,
            0.15,
          );
        }
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      coachGltfModelRef.current = null;
      coachAnimCtrlRef.current = null;
      interlocutorAnimCtrlRef.current = null;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (coachAnimCtrl) {
        coachAnimCtrl.dispose();
        coachAnimCtrl = null;
      }
      if (interlocutorAnimCtrl) {
        interlocutorAnimCtrl.dispose();
        interlocutorAnimCtrl = null;
      }
      coachLifeCtrl = null;
      interlocutorLifeCtrl = null;
      disposeEnv();
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    clubPrimary,
    clubSecondary,
    clubShortName,
    interlocutorSeed,
    effectiveInterlocutorRole,
    stableInterlocutorAppearance,
  ]);

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
      aria-hidden="true"
    />
  );
}

// NegotiationMood and Negotiation3DStageProps moved to ./stageAppearance.ts and re-exported above.

/**
 * Generates subtle executive dark walnut & architectural paneling texture for the FIFA-style negotiation room.
 */
function createExecutiveTableWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#2E1F16');
    grad.addColorStop(0.5, '#21150E');
    grad.addColorStop(1, '#160D08');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 90; i++) {
      const y = (i / 90) * 256;
      const alpha = 0.04 + ((i * 29) % 10) * 0.008;
      ctx.strokeStyle = i % 2 === 0 ? `rgba(180,126,82,${alpha})` : `rgba(12,6,2,${alpha * 1.6})`;
      ctx.lineWidth = 1 + (i % 2);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 48) {
        ctx.lineTo(x, y + Math.sin(x * 0.015 + i * 0.4) * 2.5);
      }
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Compact FIFA-style 3D Low Poly Executive Negotiation Room.
 * Features the player's customized Coach 3D (left) face-to-face with the rival Director (right)
 * across a dark wood & smoked glass conference table with mood-reactive studio lighting and animations.
 */
export function Negotiation3DStage({
  negotiationMood,
  actionCue,
  clubPrimary = '#1D4ED8',
  sellerClubPrimary = '#475569',
  coachSeed = 12,
  coachAppearance,
  sellerSeed = 'director-rival',
  economyMode = false,
  className = '',
}: Negotiation3DStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const moodRef = useRef<NegotiationMood>(negotiationMood);
  const moodChangedAtRef = useRef<number>(0);
  const coachGltfRef = useRef<THREE.Object3D | null>(null);
  const coachAnimCtrlRef = useRef<RiggedAnimationController | null>(null);
  const directorAnimCtrlRef = useRef<RiggedAnimationController | null>(null);
  const coachStyleRef = useRef<ResolvedCharacterStyle>(
    resolveCharacterStyle(coachSeed, coachAppearance),
  );

  const coachAppearanceKey = JSON.stringify(coachAppearance ?? null);
  const stableCoachAppearance = useMemo(
    () => (coachAppearance ? { ...coachAppearance } : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coachAppearanceKey],
  );

  useEffect(() => {
    moodRef.current = negotiationMood;
    moodChangedAtRef.current = performance.now();

    if (actionCue === 'sign') {
      coachAnimCtrlRef.current?.playCue('sign', { isSpeaking: false });
      directorAnimCtrlRef.current?.playCue('nod', { isSpeaking: false });
      return;
    }

    if (negotiationMood === 'accepted') {
      coachAnimCtrlRef.current?.playCue('nod', { isSpeaking: false });
      directorAnimCtrlRef.current?.playCue('nod', { isSpeaking: false });
    } else if (negotiationMood === 'thinking') {
      coachAnimCtrlRef.current?.playCue('talk', { isSpeaking: true });
      directorAnimCtrlRef.current?.playCue('idle', { isSpeaking: false });
    } else if (negotiationMood === 'rejected') {
      coachAnimCtrlRef.current?.playCue('idle', { isSpeaking: false });
      directorAnimCtrlRef.current?.playCue('talk', { isSpeaking: true });
    } else if (actionCue) {
      coachAnimCtrlRef.current?.playCue(actionCue, { isSpeaking: actionCue === 'talk' });
      directorAnimCtrlRef.current?.playCue('idle', { isSpeaking: false });
    }
  }, [negotiationMood, actionCue]);

  useEffect(() => {
    const resolved = resolveCharacterStyle(coachSeed, stableCoachAppearance);
    coachStyleRef.current = resolved;
    if (coachGltfRef.current) {
      applyCoachAppearanceToGltf(coachGltfRef.current, resolved, clubPrimary);
    }
  }, [coachSeed, stableCoachAppearance, clubPrimary]);

  useEffect(() => {
    if (economyMode) return;
    const container = containerRef.current;
    if (!container) return;
    if (!isWebGLAvailable()) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    let disposed = false;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#131614');
    scene.fog = new THREE.FogExp2('#131614', 0.072);
    const disposeEnv = applyStudioEnvironment(renderer, scene, {
      intensity: 0.52,
      exposure: 1.08,
    });

    const initialW = container.clientWidth || 560;
    const initialH = container.clientHeight || 220;
    const camera = new THREE.PerspectiveCamera(34, initialW / Math.max(1, initialH), 0.1, 30);
    renderer.setSize(initialW, initialH, false);

    const baseCamPos = new THREE.Vector3(0, 1.36, 2.38);
    const baseCamLook = new THREE.Vector3(0, 1.16, -0.05);
    camera.position.copy(baseCamPos);
    camera.lookAt(baseCamLook);

    // ================= 1. WARM EXECUTIVE OFFICE LIGHTING =================
    const hemiLight = new THREE.HemisphereLight('#FFEBD2', '#171310', 0.68);
    scene.add(hemiLight);

    // Warm overhead chandelier / boardroom spotlight
    const keySpot = new THREE.SpotLight('#FFE1B5', 36, 12, Math.PI / 2.8, 0.62, 1.4);
    keySpot.position.set(0, 3.25, 1.25);
    keySpot.target.position.set(0, 0.95, -0.05);
    keySpot.castShadow = true;
    keySpot.shadow.mapSize.set(1024, 1024);
    keySpot.shadow.bias = -0.0005;
    scene.add(keySpot, keySpot.target);

    // Warm desk-lamp rim accents (left: user club tint, right: warm amber)
    const leftAccentLight = new THREE.PointLight(
      new THREE.Color(clubPrimary || '#1D4ED8').lerp(new THREE.Color('#FFF2DC'), 0.52),
      4.5,
      6,
      1.6,
    );
    leftAccentLight.position.set(-1.75, 1.8, -0.95);
    scene.add(leftAccentLight);

    const rightOfficeLight = new THREE.PointLight('#FDE2B8', 4.2, 6, 1.6);
    rightOfficeLight.position.set(1.75, 1.85, -0.9);
    scene.add(rightOfficeLight);

    // Mood-reactive subtle ambient light (emerald on accepted, crimson on rejected, cool amber on thinking)
    const moodLight = new THREE.PointLight('#FFE4B8', 0.4, 8, 1.4);
    moodLight.position.set(0, 1.55, 0.65);
    scene.add(moodLight);

    // ================= 2. EXECUTIVE BOARDROOM ENVIRONMENT =================
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#131A26',
      roughness: 0.78,
      metalness: 0.08,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 4.2), wallMat);
    backWall.position.set(0, 1.85, -1.65);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // Vertical architectural wood slats on back wall
    const slatMat = new THREE.MeshStandardMaterial({
      color: '#2A1B12',
      roughness: 0.58,
      metalness: 0.08,
    });
    for (let i = -9; i <= 9; i++) {
      if (Math.abs(i) <= 3) continue; // leave central glass window opening
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.6, 0.05), slatMat);
      slat.position.set(i * 0.28, 1.85, -1.61);
      scene.add(slat);
    }

    // Back executive panoramic window (subtle dusk city glow)
    const windowFrameMat = new THREE.MeshStandardMaterial({
      color: '#1B2230',
      roughness: 0.4,
      metalness: 0.45,
    });
    const windowGlassMat = new THREE.MeshStandardMaterial({
      color: '#192942',
      emissive: '#162846',
      emissiveIntensity: 0.55,
      roughness: 0.16,
      metalness: 0.25,
    });
    const windowPane = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.55), windowGlassMat);
    windowPane.position.set(0, 1.72, -1.62);
    scene.add(windowPane);

    // Subtle horizontal blinds strips
    for (let b = 0; b < 5; b++) {
      const blind = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.024, 0.03), windowFrameMat);
      blind.position.set(0, 1.1 + b * 0.31, -1.59);
      scene.add(blind);
    }

    // Boardroom floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 8),
      new THREE.MeshStandardMaterial({
        color: '#0C1018',
        roughness: 0.32,
        metalness: 0.08,
        envMapIntensity: 0.75,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // ================= 3. DARK WOOD & SMOKED GLASS NEGOTIATION TABLE =================
    const tableGroup = new THREE.Group();
    const darkWoodTex = createExecutiveTableWoodTexture();
    const darkWoodMat = new THREE.MeshStandardMaterial({
      map: darkWoodTex,
      roughness: 0.32,
      metalness: 0.1,
      envMapIntensity: 0.75,
    });
    const glassTopMat = new THREE.MeshStandardMaterial({
      color: '#172230',
      roughness: 0.08,
      metalness: 0.42,
      transparent: true,
      opacity: 0.72,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#64748B',
      roughness: 0.28,
      metalness: 0.82,
    });

    // Main dark wood table frame
    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.065, 0.96), darkWoodMat);
    tableBase.position.set(0, 0.76, -0.05);
    tableBase.castShadow = true;
    tableBase.receiveShadow = true;
    tableGroup.add(tableBase);

    // Smoked glass inset center surface
    const glassInlay = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.018, 0.68), glassTopMat);
    glassInlay.position.set(0, 0.802, -0.05);
    glassInlay.receiveShadow = true;
    tableGroup.add(glassInlay);

    // Pedestal legs
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.74, 0.56), darkWoodMat);
    legL.position.set(-0.72, 0.37, -0.05);
    tableGroup.add(legL);

    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.74, 0.56), darkWoodMat);
    legR.position.set(0.72, 0.37, -0.05);
    tableGroup.add(legR);

    // Contract dossier + pen in center of table
    const folderMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.65,
      metalness: 0.08,
    });
    const paperMat = new THREE.MeshStandardMaterial({
      color: '#E2E8F0',
      roughness: 0.8,
    });
    const folder = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.012, 0.2), folderMat);
    folder.position.set(-0.04, 0.816, -0.02);
    folder.rotation.y = 0.08;
    tableGroup.add(folder);

    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.008, 0.17), paperMat);
    paper.position.set(0.02, 0.824, -0.03);
    paper.rotation.y = -0.06;
    tableGroup.add(paper);

    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8), chromeMat);
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = 0.42;
    pen.position.set(0.14, 0.82, 0.06);
    tableGroup.add(pen);

    // Subtle chrome accent bar along table front edge
    const tableEdge = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.012, 0.016), chromeMat);
    tableEdge.position.set(0, 0.785, 0.432);
    tableGroup.add(tableEdge);

    scene.add(tableGroup);

    // ================= 4. LEFT: USER'S CUSTOMIZED COACH 3D =================
    const coachAnchor = new THREE.Group();
    coachAnchor.position.set(-0.68, 0, -0.14);
    coachAnchor.rotation.y = Math.PI * 0.36;
    scene.add(coachAnchor);

    let coachHeadNode: THREE.Object3D | null = null;
    let coachHeadBaseRot = new THREE.Euler();
    let proceduralCoach: ProceduralCharacterRig | null = null;
    let coachAnimCtrl: RiggedAnimationController | null = null;
    let coachLifeCtrl: CharacterLifeController | null = null;

    const loader = new GLTFLoader();
    loader.load(
      '/assets/models/coach_3d.glb',
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const model = SkeletonUtils.clone(gltf.scene);
        normalizeGltfModel(model, 1.68);
        applyCoachAppearanceToGltf(model, coachStyleRef.current, clubPrimary);
        coachAnchor.add(model);
        coachGltfRef.current = model;
        coachLifeCtrl = createCharacterLifeController(model, {
          blinkEnabled: true,
          seed: hashSeed(`neg-coach-${coachSeed}`),
        });
        coachHeadNode = findHeadRigNode(model);
        if (coachHeadNode) {
          coachHeadBaseRot = coachHeadNode.rotation.clone();
        }
        const ctrl = createRiggedAnimationController(model, gltf.animations ?? []);
        if (ctrl) {
          coachAnimCtrl = ctrl;
          coachAnimCtrlRef.current = ctrl;
          const initialCue: StageActionCue =
            moodRef.current === 'accepted'
              ? 'nod'
              : moodRef.current === 'thinking'
                ? 'talk'
                : 'enter';
          ctrl.playCue(initialCue, { isSpeaking: moodRef.current === 'thinking' });
        }
      },
      undefined,
      () => {
        if (disposed) return;
        proceduralCoach = createStylizedCharacter3D(coachStyleRef.current, clubPrimary, {
          isSeatedAtDesk: true,
        });
        coachAnchor.add(proceduralCoach.root);
      },
    );

    // ================= 5. RIGHT: RIVAL DIRECTOR / AGENT 3D =================
    const directorAnchor = new THREE.Group();
    directorAnchor.position.set(0.68, 0, -0.14);
    directorAnchor.rotation.y = -Math.PI * 0.36;
    scene.add(directorAnchor);

    const directorStyle = resolveCharacterStyle(sellerSeed, {
      outfit: 'terno',
      mouthStyle: 'serio',
    });

    let directorHeadNode: THREE.Object3D | null = null;
    let directorHeadBaseRot = new THREE.Euler();
    let proceduralDirector: ProceduralCharacterRig | null = null;
    let directorAnimCtrl: RiggedAnimationController | null = null;
    let directorLifeCtrl: CharacterLifeController | null = null;

    loader.load(
      '/assets/models/president_3d.glb',
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const model = SkeletonUtils.clone(gltf.scene);
        normalizeGltfModel(model, 1.68);
        applyInterlocutorAppearanceToGltf(model, 'president', directorStyle, sellerClubPrimary);
        directorAnchor.add(model);
        directorLifeCtrl = createCharacterLifeController(model, {
          blinkEnabled: true,
          seed: hashSeed(`neg-director-${sellerSeed}`),
        });
        directorHeadNode = findHeadRigNode(model);
        if (directorHeadNode) {
          directorHeadBaseRot = directorHeadNode.rotation.clone();
        }
        const ctrl = createRiggedAnimationController(model, gltf.animations ?? []);
        if (ctrl) {
          directorAnimCtrl = ctrl;
          directorAnimCtrlRef.current = ctrl;
          const initialCue: StageActionCue =
            moodRef.current === 'accepted' ? 'nod' : 'enter';
          ctrl.playCue(initialCue, { isSpeaking: false });
        }
      },
      undefined,
      () => {
        if (disposed) return;
        proceduralDirector = createStylizedCharacter3D(directorStyle, sellerClubPrimary, {
          isSeatedAtDesk: true,
        });
        directorAnchor.add(proceduralDirector.root);
      },
    );

    // ================= 6. RESIZE OBSERVER =================
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.round(entry.contentRect.width));
        const h = Math.max(1, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    // ================= 7. MOOD-REACTIVE ANIMATION LOOP =================
    let rafId = 0;
    const timer = new THREE.Timer();
    let elapsed = 0;

    const colorNeutral = new THREE.Color('#FFE4B8');
    const colorThinking = new THREE.Color('#FBBF24');
    const colorAccepted = new THREE.Color('#10B981');
    const colorRejected = new THREE.Color('#EF4444');

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      timer.update();
      const delta = Math.min(Math.max(0, timer.getDelta()), 0.05);
      elapsed += delta;

      const mood = moodRef.current;
      const lerpAlpha = 1 - Math.exp(-5.0 * delta);

      // Subtle camera float
      camera.position.x = baseCamPos.x + Math.sin(elapsed * 0.45) * 0.025;
      camera.position.y = baseCamPos.y + Math.cos(elapsed * 0.35) * 0.012;
      camera.lookAt(baseCamLook);

      // Mood lighting interpolation
      const targetLightColor =
        mood === 'accepted'
          ? colorAccepted
          : mood === 'rejected'
            ? colorRejected
            : mood === 'thinking'
              ? colorThinking
              : colorNeutral;
      const targetLightIntensity =
        mood === 'accepted'
          ? 14
          : mood === 'rejected'
            ? 14
            : mood === 'thinking'
              ? 6.5
              : 1.5;

      moodLight.color.lerp(targetLightColor, lerpAlpha);
      moodLight.intensity = THREE.MathUtils.lerp(moodLight.intensity, targetLightIntensity, lerpAlpha);

      // Update rigged GLB animation controllers & procedural character life (organic blink)
      if (coachAnimCtrl) coachAnimCtrl.update(delta);
      if (directorAnimCtrl) directorAnimCtrl.update(delta);
      if (coachLifeCtrl) coachLifeCtrl.update(delta, elapsed);
      if (directorLifeCtrl) directorLifeCtrl.update(delta, elapsed);

      // Target body & head posture offsets by mood
      let coachPitch = 0;
      let coachYaw = 0;
      let coachLean = 0;
      let dirPitch = 0;
      let dirYaw = 0;
      let dirLean = 0;

      if (mood === 'accepted') {
        // Firm positive nod from both + confident lean-in
        const nod = Math.sin(elapsed * 5.2) * 0.14 + 0.05;
        coachPitch = nod;
        dirPitch = Math.sin(elapsed * 5.2 + 0.4) * 0.14 + 0.05;
        coachLean = 0.05;
        dirLean = 0.05;
      } else if (mood === 'rejected') {
        // Rival director firm negative head shake + slight lean back
        dirYaw = Math.sin(elapsed * 6.8) * 0.24;
        dirLean = -0.06;
        coachPitch = 0.06;
      } else if (mood === 'thinking') {
        // Reflective tilt during counter-offer
        coachLean = 0.035;
        dirLean = 0.025;
        dirPitch = 0.05 + Math.sin(elapsed * 1.6) * 0.025;
        coachPitch = Math.sin(elapsed * 1.4 + 0.5) * 0.025;
      } else {
        // Calm neutral breathing & subtle attentive motion
        coachPitch = Math.sin(elapsed * 1.4) * 0.025;
        dirPitch = Math.sin(elapsed * 1.5 + 0.8) * 0.025;
      }

      // Apply subtle posture to anchor groups (works for both GLB and procedural)
      coachAnchor.position.y = Math.sin(elapsed * 1.8) * 0.006;
      coachAnchor.rotation.z = THREE.MathUtils.lerp(coachAnchor.rotation.z, -coachLean, lerpAlpha);

      directorAnchor.position.y = Math.sin(elapsed * 1.9 + 0.9) * 0.006;
      directorAnchor.rotation.z = THREE.MathUtils.lerp(directorAnchor.rotation.z, dirLean, lerpAlpha);

      // Apply head reactions to GLB Head_Rig if available, else subtle anchor yaw/pitch
      if (coachHeadNode) {
        coachHeadNode.rotation.x = THREE.MathUtils.lerp(
          coachHeadNode.rotation.x,
          coachHeadBaseRot.x + coachPitch,
          lerpAlpha,
        );
        coachHeadNode.rotation.y = THREE.MathUtils.lerp(
          coachHeadNode.rotation.y,
          coachHeadBaseRot.y + coachYaw,
          lerpAlpha,
        );
      } else if (proceduralCoach) {
        proceduralCoach.headGroup.rotation.x = THREE.MathUtils.lerp(
          proceduralCoach.headGroup.rotation.x,
          coachPitch,
          lerpAlpha,
        );
        proceduralCoach.headGroup.rotation.y = THREE.MathUtils.lerp(
          proceduralCoach.headGroup.rotation.y,
          coachYaw,
          lerpAlpha,
        );
      } else {
        coachAnchor.rotation.x = THREE.MathUtils.lerp(coachAnchor.rotation.x, coachPitch * 0.45, lerpAlpha);
      }

      if (directorHeadNode) {
        directorHeadNode.rotation.x = THREE.MathUtils.lerp(
          directorHeadNode.rotation.x,
          directorHeadBaseRot.x + dirPitch,
          lerpAlpha,
        );
        directorHeadNode.rotation.y = THREE.MathUtils.lerp(
          directorHeadNode.rotation.y,
          directorHeadBaseRot.y + dirYaw,
          lerpAlpha,
        );
      } else if (proceduralDirector) {
        proceduralDirector.headGroup.rotation.x = THREE.MathUtils.lerp(
          proceduralDirector.headGroup.rotation.x,
          dirPitch,
          lerpAlpha,
        );
        proceduralDirector.headGroup.rotation.y = THREE.MathUtils.lerp(
          proceduralDirector.headGroup.rotation.y,
          dirYaw,
          lerpAlpha,
        );
      } else {
        directorAnchor.rotation.y = THREE.MathUtils.lerp(
          directorAnchor.rotation.y,
          -Math.PI * 0.36 + dirYaw * 0.65,
          lerpAlpha,
        );
        directorAnchor.rotation.x = THREE.MathUtils.lerp(
          directorAnchor.rotation.x,
          dirPitch * 0.45,
          lerpAlpha,
        );
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      coachGltfRef.current = null;
      coachAnimCtrlRef.current = null;
      directorAnimCtrlRef.current = null;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (coachAnimCtrl) {
        coachAnimCtrl.dispose();
        coachAnimCtrl = null;
      }
      if (directorAnimCtrl) {
        directorAnimCtrl.dispose();
        directorAnimCtrl = null;
      }
      coachLifeCtrl = null;
      directorLifeCtrl = null;
      disposeEnv();
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [economyMode, clubPrimary, sellerClubPrimary, sellerSeed]);

  if (economyMode || !isWebGLAvailable()) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={`relative h-[190px] w-full overflow-hidden rounded-sm bg-[#0B101A] sm:h-[220px] ${className}`}
      aria-hidden="true"
    />
  );
}
