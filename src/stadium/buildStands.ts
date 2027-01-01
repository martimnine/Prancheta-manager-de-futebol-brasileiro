import * as THREE from 'three';
import {
  HEAD_PALETTE,
  PITCH,
  type StandSpec,
  createSeededRandom,
  getStandOuterBounds,
  isAisleOrTunnel,
} from './dimensions';
import {
  SERIE_A_STADIUMS,
  getStandSpecWithOffset,
  type ClubStadiumProfile,
} from './clubs';
import type { StadiumTextures } from './textures';

interface CrowdSlot {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  bodyColor: number;
  headColor: number;
}

function getRowMetrics(frontWallHeight: number, spec: StandSpec, rowIndex: number) {
  const safeRow = Math.max(0, Math.min(spec.rows - 1, rowIndex));
  return {
    offset: spec.innerOffset + safeRow * spec.rowDepth + spec.rowDepth * 0.5,
    y: frontWallHeight + safeRow * spec.rowRise,
  };
}

/**
 * Generates terraced concrete seating geometry for one straight stand wing,
 * spanning along local X from -halfLength to +halfLength and stepping outward along -Z.
 */
function buildTerraceSection(
  length: number,
  spec: StandSpec,
  frontWallHeight: number,
  concreteMat: THREE.MeshStandardMaterial,
  stepLipMat: THREE.MeshStandardMaterial,
  aisleMat: THREE.MeshStandardMaterial,
  tierBandMat: THREE.MeshStandardMaterial,
  aisleSpacing: number,
  tunnelOffsetX: number | null,
  includeBackWall = true,
): THREE.Group {
  const hasCenterTunnel = tunnelOffsetX !== null;
  const section = new THREE.Group();
  const bounds = {
    outerOffset: spec.innerOffset + spec.rows * spec.rowDepth,
    topY: frontWallHeight + spec.rows * spec.rowRise,
  };
  const halfLen = length * 0.5;

  // Front concrete perimeter wall below row 0
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(length, frontWallHeight + 0.2, 0.55),
    concreteMat,
  );
  wall.position.set(0, frontWallHeight * 0.5 - 0.1, -spec.innerOffset);
  wall.receiveShadow = true;
  section.add(wall);

  const railGeo = new THREE.BoxGeometry(length, 0.18, 0.18);
  const rail = new THREE.Mesh(railGeo, hasCenterTunnel ? tierBandMat : stepLipMat);
  rail.position.set(0, frontWallHeight + 0.12, -spec.innerOffset + 0.2);
  section.add(rail);

  // Extruded stepped profile for crisp architectural concrete risers
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(spec.rows * spec.rowDepth, 0);
  shape.lineTo(spec.rows * spec.rowDepth, bounds.topY);
  for (let r = spec.rows - 1; r >= 0; r--) {
    const xBack = (r + 1) * spec.rowDepth;
    const xFront = r * spec.rowDepth;
    const yTop = frontWallHeight + r * spec.rowRise;
    shape.lineTo(xBack, yTop);
    shape.lineTo(xFront, yTop);
  }
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    steps: 1,
  });
  extrudeGeo.rotateY(Math.PI * 0.5);
  extrudeGeo.translate(-halfLen, 0, -spec.innerOffset);

  const bowlMesh = new THREE.Mesh(extrudeGeo, concreteMat);
  bowlMesh.receiveShadow = true;
  bowlMesh.castShadow = true;
  section.add(bowlMesh);

  // Mid-tier architectural fascia ribbon separating lower & upper rings
  if (spec.rows >= 12) {
    const midRow = Math.min(8, Math.floor(spec.rows * 0.4));
    const midMetrics = getRowMetrics(frontWallHeight, spec, midRow);
    const concourseStrip = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.22, spec.rowDepth + 0.18),
      aisleMat,
    );
    concourseStrip.position.set(0, midMetrics.y + 0.04, -midMetrics.offset);
    concourseStrip.receiveShadow = true;
    section.add(concourseStrip);

    const bandStrip = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.34, 0.16),
      tierBandMat,
    );
    bandStrip.position.set(0, midMetrics.y + 0.18, -midMetrics.offset + spec.rowDepth * 0.48);
    section.add(bandStrip);
  }

  // Sloped radial stair aisle strips
  const aisleCount = Math.floor(halfLen / aisleSpacing);
  const slopeLen = Math.hypot(spec.rows * spec.rowDepth, spec.rows * spec.rowRise);
  const slopeAngle = Math.atan2(spec.rows * spec.rowRise, spec.rows * spec.rowDepth);
  const stairGeo = new THREE.BoxGeometry(1.5, 0.28, slopeLen);
  for (let k = -aisleCount; k <= aisleCount; k++) {
    if (k === 0) continue;
    const ax = k * aisleSpacing;
    if (Math.abs(ax) > halfLen - 2.2) continue;
    const stair = new THREE.Mesh(stairGeo, aisleMat);
    stair.position.set(
      ax,
      frontWallHeight + spec.rows * spec.rowRise * 0.5 + 0.06,
      -(spec.innerOffset + spec.rows * spec.rowDepth * 0.5),
    );
    stair.rotation.x = slopeAngle;
    stair.receiveShadow = true;
    section.add(stair);
  }

  // Solid dark rear concourse wall backing the stand
  if (includeBackWall) {
    const backWallHeight = Math.max(bounds.topY + 2.2, spec.roofBackHeight + 0.8);
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(length + 4, backWallHeight, 1.4),
      concreteMat,
    );
    backWall.position.set(0, backWallHeight * 0.5, -bounds.outerOffset - 0.6);
    section.add(backWall);
  }

  // Recessed players' tunnel alcove positioned dynamically per club
  if (tunnelOffsetX !== null) {
    const tunnelGroup = new THREE.Group();
    tunnelGroup.position.set(tunnelOffsetX, 0, -spec.innerOffset);

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e252f,
      roughness: 0.42,
      metalness: 0.65,
    });
    const darkInteriorMat = new THREE.MeshStandardMaterial({
      color: 0x070a0f,
      roughness: 0.95,
      metalness: 0.0,
    });
    const accentGlowMat = new THREE.MeshBasicMaterial({
      color: 0xa6bede,
      transparent: true,
      opacity: 0.45,
    });

    const voidBox = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.6, 4.2), darkInteriorMat);
    voidBox.position.set(0, 1.8, -1.6);
    tunnelGroup.add(voidBox);

    const jambGeo = new THREE.BoxGeometry(1.15, 4.1, 4.4);
    const leftJamb = new THREE.Mesh(jambGeo, concreteMat);
    leftJamb.position.set(-3.65, 2.05, -1.5);
    tunnelGroup.add(leftJamb);
    const rightJamb = new THREE.Mesh(jambGeo, concreteMat);
    rightJamb.position.set(3.65, 2.05, -1.5);
    tunnelGroup.add(rightJamb);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.72, 4.5), frameMat);
    lintel.position.set(0, 4.15, -1.45);
    lintel.castShadow = true;
    tunnelGroup.add(lintel);

    const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 0.25), accentGlowMat);
    lightStrip.position.set(0, 3.55, 0.2);
    tunnelGroup.add(lightStrip);

    for (const s of [-1, 1] as const) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.4, 2.8), concreteMat);
      wing.position.set(s * 3.15, 0.7, 1.15);
      tunnelGroup.add(wing);
    }

    section.add(tunnelGroup);
  }

  return section;
}

/**
 * Builds dark cantilevered structural steel roof canopy with club-specific signature geometry
 * (`ribbed_modern` radial leaf ribs for Beira-Rio, `arch_truss` twin arches for Nilton Santos).
 */
function buildRoofCanopy(
  length: number,
  spec: StandSpec,
  frontWallHeight: number,
  profile: ClubStadiumProfile,
  steelMat: THREE.MeshStandardMaterial,
  deckMat: THREE.MeshStandardMaterial,
  fasciaMat: THREE.MeshStandardMaterial,
  emitterMat: THREE.MeshBasicMaterial,
  lightGlowMat: THREE.SpriteMaterial,
  trussSpacing: number,
  addLightHalos: boolean,
  addArches = false,
): THREE.Group {
  const roof = new THREE.Group();
  const bounds = {
    outerOffset: spec.innerOffset + spec.rows * spec.rowDepth,
    topY: frontWallHeight + spec.rows * spec.rowRise,
  };
  const backZ = -bounds.outerOffset - 1.2;
  const frontZ = -spec.innerOffset + spec.roofOverhang;
  const depth = Math.max(8, frontZ - backZ);
  const centerZ = backZ + depth * 0.5;
  const rise = spec.roofFrontHeight - spec.roofBackHeight;
  const tilt = Math.atan2(rise, depth);
  const deckLen = Math.hypot(depth, rise);
  const centerY = (spec.roofFrontHeight + spec.roofBackHeight) * 0.5;

  // Main dark structural roof deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(length + 6, 0.55, deckLen), deckMat);
  deck.position.set(0, centerY + 0.28, centerZ);
  deck.rotation.x = -tilt;
  deck.castShadow = true;
  deck.receiveShadow = true;
  roof.add(deck);

  // Leading-edge fascia box girder
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(length + 6.4, 1.32, 1.25), fasciaMat);
  fascia.position.set(0, spec.roofFrontHeight + 0.35, frontZ);
  fascia.castShadow = true;
  roof.add(fascia);

  // Structural underside ribs (emphasized as sculptural light fins on Beira-Rio ribbed_modern)
  const isRibbed = profile.roof.style === 'ribbed_modern';
  const effectiveSpacing = isRibbed ? trussSpacing * 0.62 : trussSpacing;
  const trussCount = Math.max(4, Math.floor(length / effectiveSpacing));
  const ribGeo = new THREE.BoxGeometry(isRibbed ? 0.58 : 0.42, isRibbed ? 1.15 : 0.85, deckLen - 0.8);
  const rearColGeo = new THREE.BoxGeometry(0.72, spec.roofBackHeight + 0.6, 0.82);

  for (let i = 0; i <= trussCount; i++) {
    const x = -length * 0.5 + (i / trussCount) * length;
    const rib = new THREE.Mesh(ribGeo, steelMat);
    rib.position.set(x, centerY - (isRibbed ? 0.12 : 0.48), centerZ);
    rib.rotation.x = -tilt;
    rib.castShadow = true;
    roof.add(rib);

    // On Beira-Rio ribbed_modern, add signature curved upper white steel fins along the roofline
    if (isRibbed) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 1.35, deckLen * 0.92),
        steelMat,
      );
      fin.position.set(x, centerY + 1.05, centerZ + 0.1);
      fin.rotation.x = -tilt - 0.04;
      roof.add(fin);
    }

    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, deckLen * 0.78), steelMat);
    brace.position.set(x, centerY - 1.02, centerZ - depth * 0.04);
    brace.rotation.x = -tilt;
    roof.add(brace);

    const col = new THREE.Mesh(rearColGeo, steelMat);
    col.position.set(x, (spec.roofBackHeight + 0.6) * 0.5, backZ - 0.25);
    roof.add(col);
  }

  // Longitudinal purlin beams
  for (const frac of [0.22, 0.55, 0.84]) {
    const pz = backZ + frac * depth;
    const py = spec.roofBackHeight + frac * rise - 0.85;
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(length + 5, 0.38, 0.42), steelMat);
    purlin.position.set(0, py, pz);
    roof.add(purlin);
  }

  // Iconic twin structural metallic arch (Nilton Santos / Engenhão)
  if (addArches) {
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-length * 0.46, spec.roofBackHeight - 0.5, backZ + 2),
      new THREE.Vector3(-length * 0.24, spec.roofFrontHeight + 11.2, centerZ + 1.5),
      new THREE.Vector3(0, spec.roofFrontHeight + 14.5, centerZ + 2.0),
      new THREE.Vector3(length * 0.24, spec.roofFrontHeight + 11.2, centerZ + 1.5),
      new THREE.Vector3(length * 0.46, spec.roofBackHeight - 0.5, backZ + 2),
    ]);
    const archTube = new THREE.Mesh(
      new THREE.TubeGeometry(archCurve, 36, 0.68, 10, false),
      steelMat,
    );
    roof.add(archTube);
  }

  // Integrated linear LED stadium light housing & emitters
  const barHousing = new THREE.Mesh(
    new THREE.BoxGeometry(length + 2, 0.52, 0.85),
    fasciaMat,
  );
  barHousing.position.set(0, spec.roofFrontHeight - 0.42, frontZ - 0.65);
  roof.add(barHousing);

  const bankCount = Math.max(6, Math.floor(length / 11));
  const bankGeo = new THREE.BoxGeometry(3.8, 0.36, 0.52);
  for (let i = 0; i < bankCount; i++) {
    const bx = -length * 0.45 + (i / Math.max(1, bankCount - 1)) * (length * 0.9);
    const lamp = new THREE.Mesh(bankGeo, emitterMat);
    lamp.position.set(bx, spec.roofFrontHeight - 0.56, frontZ - 0.35);
    lamp.rotation.x = 0.38;
    roof.add(lamp);

    if (addLightHalos) {
      const halo = new THREE.Sprite(lightGlowMat);
      halo.position.set(bx, spec.roofFrontHeight - 0.72, frontZ - 0.05);
      halo.scale.set(17, 10, 1);
      roof.add(halo);
    }
  }

  return roof;
}

/**
 * Historic neoclassical monument facade behind the east end (São Januário signature).
 */
function buildHistoricFacade(spec: StandSpec, concreteMat: THREE.MeshStandardMaterial): THREE.Group {
  const facade = new THREE.Group();
  const bounds = {
    outerOffset: spec.innerOffset + spec.rows * spec.rowDepth,
  };
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x3b3835,
    roughness: 0.82,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x736b62,
    roughness: 0.72,
    metalness: 0.12,
  });

  // Main historic colonnade wall behind East stand
  const main = new THREE.Mesh(new THREE.BoxGeometry(42, 16, 2.2), wallMat);
  main.position.set(0, 8, -bounds.outerOffset - 1.8);
  facade.add(main);

  // Decorative pilasters + cornice
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(44, 1.1, 2.8), trimMat);
  cornice.position.set(0, 16.4, -bounds.outerOffset - 1.7);
  facade.add(cornice);

  for (let x = -18; x <= 18; x += 6) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.9, 15.5, 2.6), trimMat);
    pilaster.position.set(x, 7.8, -bounds.outerOffset - 1.6);
    facade.add(pilaster);
  }

  // Subtle central gable pediment
  const gable = new THREE.Mesh(new THREE.BoxGeometry(14, 3.2, 2.6), wallMat);
  gable.position.set(0, 18.0, -bounds.outerOffset - 1.7);
  facade.add(gable);
  void concreteMat;
  return facade;
}

/**
 * Architectural VIP skyboxes + optional raised broadcast press cabin along the chosen stand.
 */
function buildVipAndPressBox(
  standLength: number,
  spec: StandSpec,
  frontWallHeight: number,
  profile: ClubStadiumProfile,
): THREE.Group {
  const vip = profile.interior.vipPress;
  const group = new THREE.Group();
  const boxW = Math.min(standLength * 0.78, Math.max(22, standLength * vip.spanFraction));
  const rowFrac = vip.level === 'upper' ? 0.72 : 0.42;
  const targetRow = Math.max(2, Math.floor(spec.rows * rowFrac));
  const m = getRowMetrics(frontWallHeight, spec, targetRow);
  const boxY = m.y + (vip.level === 'upper' ? 1.5 : 0.9);
  const boxZ = -m.offset - 0.8;

  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(vip.frameHex),
    roughness: 0.42,
    metalness: 0.62,
  });
  const smokedGlassColor = new THREE.Color(vip.glassHex).lerp(new THREE.Color(0x0b121c), 0.72);
  const glassMat = new THREE.MeshStandardMaterial({
    color: smokedGlassColor,
    roughness: 0.12,
    metalness: 0.55,
    emissive: new THREE.Color(profile.exterior.nightWindowHex),
    emissiveIntensity: 0.08,
  });
  const stripMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(profile.exterior.nightWindowHex),
  });

  // Main horizontal suite soffit & header
  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.42, 3.2), frameMat);
  baseSlab.position.set(0, boxY - 0.1, boxZ);
  group.add(baseSlab);

  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(boxW + 0.8, 0.48, 3.6), frameMat);
  roofSlab.position.set(0, boxY + 2.65, boxZ);
  roofSlab.castShadow = true;
  group.add(roofSlab);

  // Recessed tinted glass VIP window band
  const glassWall = new THREE.Mesh(new THREE.BoxGeometry(boxW - 0.6, 2.5, 0.28), glassMat);
  glassWall.position.set(0, boxY + 1.25, boxZ + 1.15);
  group.add(glassWall);

  // Warm interior ceiling strip glow
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(boxW - 1.4, 0.12, 0.22), stripMat);
  lightBar.position.set(0, boxY + 2.38, boxZ + 1.0);
  group.add(lightBar);

  // Suite divider mullions
  const mullionCount = Math.max(4, Math.floor(boxW / 6.2));
  const mulGeo = new THREE.BoxGeometry(0.32, 2.65, 0.45);
  for (let i = 0; i <= mullionCount; i++) {
    const mx = -boxW * 0.5 + (i / mullionCount) * boxW;
    const mul = new THREE.Mesh(mulGeo, frameMat);
    mul.position.set(mx, boxY + 1.28, boxZ + 1.26);
    group.add(mul);
  }

  // Optional elevated broadcast press cabin on top center
  if (vip.hasPressCabin) {
    const pressW = Math.min(18, boxW * 0.4);
    const pressBody = new THREE.Mesh(new THREE.BoxGeometry(pressW, 2.1, 2.8), frameMat);
    pressBody.position.set(0, boxY + 3.85, boxZ - 0.35);
    group.add(pressBody);

    const pressWin = new THREE.Mesh(new THREE.BoxGeometry(pressW - 1.2, 1.35, 0.24), glassMat);
    pressWin.position.set(0, boxY + 3.9, boxZ + 1.08);
    pressWin.rotation.x = 0.12;
    group.add(pressWin);
  }

  return group;
}

/**
 * Full arched dome vault spanning across the stadium bowl (Ligga Arena signature).
 */
function buildFullDomeRoof(
  spanX: number,
  minZ: number,
  maxZ: number,
  springY: number,
  deckMat: THREE.MeshStandardMaterial,
  steelMat: THREE.MeshStandardMaterial,
  fasciaMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const dome = new THREE.Group();
  dome.name = 'roof_full_dome';

  const spanZ = maxZ - minZ;
  const centerZ = (minZ + maxZ) * 0.5;
  const archHeight = 13.5;
  const ribCount = 9;
  const southSpringY = 4.6;

  for (let i = 0; i < ribCount; i++) {
    const x = -spanX * 0.47 + (i / (ribCount - 1)) * (spanX * 0.94);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, springY - 1.2, minZ),
      new THREE.Vector3(x, springY + archHeight * 0.72, centerZ - spanZ * 0.24),
      new THREE.Vector3(x, springY + archHeight * 0.96, centerZ),
      new THREE.Vector3(x, Math.max(southSpringY + 8.5, springY * 0.75 + archHeight * 0.58), centerZ + spanZ * 0.26),
      new THREE.Vector3(x, southSpringY, maxZ),
    ]);
    const archTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.7, 8, false), steelMat);
    dome.add(archTube);
  }

  // Sweeping side vault canopies framing the central skylight opening
  const northShell = new THREE.Mesh(new THREE.BoxGeometry(spanX + 2.4, 0.8, spanZ * 0.3), deckMat);
  northShell.position.set(0, springY + archHeight * 0.55, minZ + spanZ * 0.16);
  northShell.rotation.x = -0.26;
  northShell.castShadow = true;
  dome.add(northShell);

  const northLip = new THREE.Mesh(new THREE.BoxGeometry(spanX + 2.8, 1.05, 1.25), fasciaMat);
  northLip.position.set(0, springY + archHeight * 0.74, minZ + spanZ * 0.3);
  dome.add(northLip);

  const southShell = new THREE.Mesh(new THREE.BoxGeometry(spanX + 2.4, 0.8, spanZ * 0.24), deckMat);
  southShell.position.set(0, southSpringY + 5.8, maxZ - spanZ * 0.13);
  southShell.rotation.x = 0.38;
  southShell.castShadow = true;
  dome.add(southShell);

  const southLip = new THREE.Mesh(new THREE.BoxGeometry(spanX + 2.8, 1.05, 1.25), fasciaMat);
  southLip.position.set(0, southSpringY + 10.1, maxZ - spanZ * 0.24);
  dome.add(southLip);

  // Translucent dark skylight panels across the upper central bay
  const skylightMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d63,
    roughness: 0.22,
    metalness: 0.35,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const skylight = new THREE.Mesh(new THREE.PlaneGeometry(spanX * 0.88, spanZ * 0.44), skylightMat);
  skylight.rotation.x = -Math.PI * 0.5;
  skylight.position.set(0, springY + archHeight * 0.88, centerZ + spanZ * 0.03);
  dome.add(skylight);

  return dome;
}

function appendCrowdSlots(
  out: CrowdSlot[],
  length: number,
  spec: StandSpec,
  frontWallHeight: number,
  crowdDensity: number,
  crowdPalette: readonly number[],
  aisleSpacing: number,
  hasCenterTunnel: boolean,
  worldMatrix: THREE.Matrix4,
  rng: () => number,
) {
  const halfLen = length * 0.5 - 1.1;
  const colSpacing = 0.72;
  const tempPos = new THREE.Vector3();
  const baseQuat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  baseQuat.setFromRotationMatrix(worldMatrix);
  euler.setFromQuaternion(baseQuat);

  const midSkipRow = spec.rows >= 12 ? Math.min(8, Math.floor(spec.rows * 0.4)) : -1;

  for (let r = 0; r < spec.rows; r++) {
    if (r === midSkipRow) continue;
    const metrics = getRowMetrics(frontWallHeight, spec, r);

    for (let x = -halfLen; x <= halfLen; x += colSpacing) {
      if (isAisleOrTunnel(x, r, aisleSpacing, 0.92, hasCenterTunnel)) continue;
      if (rng() > crowdDensity) continue;

      const jitterX = (rng() - 0.5) * 0.2;
      const jitterZ = (rng() - 0.5) * 0.14;
      tempPos.set(x + jitterX, metrics.y, -metrics.offset + jitterZ);
      tempPos.applyMatrix4(worldMatrix);

      const bodyColor = crowdPalette[Math.floor(rng() * crowdPalette.length)];
      const headColor = HEAD_PALETTE[Math.floor(rng() * HEAD_PALETTE.length)];
      const s = 0.88 + rng() * 0.24;
      const standBoost = rng() > 0.92 ? 0.18 : 0;

      out.push({
        x: tempPos.x,
        y: tempPos.y,
        z: tempPos.z,
        rotY: euler.y + (rng() - 0.5) * 0.26,
        scaleX: s * (0.94 + rng() * 0.14),
        scaleY: s + standBoost,
        scaleZ: s * (0.9 + rng() * 0.16),
        bodyColor,
        headColor,
      });
    }
  }
}

function buildCornerInfill(
  profile: ClubStadiumProfile,
  northSpec: StandSpec,
  endSpec: StandSpec,
  southSpec: StandSpec,
  concreteMat: THREE.MeshStandardMaterial,
  darkSteelMat: THREE.MeshStandardMaterial,
  emitterMat: THREE.MeshBasicMaterial,
  lightGlowMat: THREE.SpriteMaterial,
): THREE.Group {
  const group = new THREE.Group();
  const northOuter = getStandOuterBounds(northSpec).outerOffset;
  const endOuter = getStandOuterBounds(endSpec).outerOffset;
  const southOuter = getStandOuterBounds(southSpec).outerOffset;
  const cornerX = PITCH.halfLength + profile.pitch.runoffX + profile.stands.standOffset;
  const cornerZ = PITCH.halfWidth + profile.pitch.runoffZ + profile.stands.standOffset;

  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  const isOpenNorth = profile.roof.style === 'open_bowl';
  const northCornerH = isOpenNorth
    ? profile.stands.frontWallHeight + northSpec.rows * northSpec.rowRise + 1.2
    : northSpec.roofBackHeight + 1.1;

  for (const [sx, sz] of corners) {
    const blockW = endOuter - cornerX + 4.5;
    const blockD = (sz < 0 ? northOuter : southOuter) - cornerZ + 4.5;
    const blockH = sz < 0 ? northCornerH : 3.6;

    const bastion = new THREE.Mesh(new THREE.BoxGeometry(blockW, blockH, blockD), concreteMat);
    bastion.position.set(
      sx * (cornerX + blockW * 0.5 - 2.2),
      blockH * 0.5,
      sz * (cornerZ + blockD * 0.5 - 2.2),
    );
    group.add(bastion);

    // Floodlight rigs vary per club (corner_towers, hybrid_ring, sideline_masts, roof_integrated)
    const lightCfg = profile.interior.lighting;
    const showCornerMast =
      sz < 0 &&
      (lightCfg.rig === 'corner_towers' ||
        lightCfg.rig === 'hybrid_ring' ||
        (profile.roof.showCornerTowers && lightCfg.rig !== 'roof_integrated'));
    if (showCornerMast) {
      const mastGroup = new THREE.Group();
      const poleHeight = lightCfg.poleHeight > 0 ? lightCfg.poleHeight : 14;
      mastGroup.position.set(sx * (cornerX + 9.5), blockH - 0.4, sz * (cornerZ + 9.5));

      const mastPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.72, poleHeight, 10),
        darkSteelMat,
      );
      mastPole.position.y = poleHeight * 0.5;
      mastGroup.add(mastPole);

      const headGroup = new THREE.Group();
      headGroup.position.y = poleHeight + 0.1;
      headGroup.lookAt(0, 0, 0);

      const bankH = 1.15 + lightCfg.bankRows * 0.72;
      const rigFrame = new THREE.Mesh(new THREE.BoxGeometry(7.2, bankH, 0.9), darkSteelMat);
      headGroup.add(rigFrame);

      const panelGeo = new THREE.BoxGeometry(1.45, 0.58, 0.24);
      for (let col = -1.5; col <= 1.5; col += 1) {
        for (let r = 0; r < lightCfg.bankRows; r++) {
          const ry = -bankH * 0.34 + (r / Math.max(1, lightCfg.bankRows - 1)) * (bankH * 0.68);
          const panel = new THREE.Mesh(panelGeo, emitterMat);
          panel.position.set(col * 1.65, ry, 0.48);
          headGroup.add(panel);
        }
      }

      const mastHalo = new THREE.Sprite(lightGlowMat);
      mastHalo.position.set(0, 0, 0.95);
      mastHalo.scale.set(lightCfg.rig === 'corner_towers' ? 28 : 22, 18, 1);
      headGroup.add(mastHalo);

      mastGroup.add(headGroup);
      group.add(mastGroup);
    }
  }

  // Additional sideline floodlight poles for sideline_masts or 6/8 pole arenas
  const lightCfg = profile.interior.lighting;
  if (lightCfg.rig === 'sideline_masts') {
    const poleCount = Math.max(4, lightCfg.poleCount);
    const perSide = Math.max(2, Math.floor(poleCount * 0.5));
    const poleH = Math.max(15, lightCfg.poleHeight);
    for (let i = 0; i < perSide; i++) {
      const frac = perSide === 1 ? 0 : i / (perSide - 1) - 0.5;
      const px = frac * (PITCH.length * 0.86);
      const mast = new THREE.Group();
      mast.position.set(px, northCornerH - 1.0, -(northOuter - 1.5));

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.52, poleH, 8), darkSteelMat);
      shaft.position.y = poleH * 0.5;
      mast.add(shaft);

      const head = new THREE.Group();
      head.position.y = poleH;
      head.lookAt(px * 0.35, 0, 0);
      head.add(new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.0, 0.65), darkSteelMat));
      for (let c = -1; c <= 1; c++) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 0.2), emitterMat);
        lamp.position.set(c * 1.45, 0, 0.36);
        head.add(lamp);
      }
      const halo = new THREE.Sprite(lightGlowMat);
      halo.position.set(0, 0, 0.7);
      halo.scale.set(18, 12, 1);
      head.add(halo);
      mast.add(head);
      group.add(mast);
    }
  } else if (lightCfg.rig === 'corner_towers' && lightCfg.poleCount >= 6) {
    for (const sx of [-1, 1] as const) {
      const poleH = lightCfg.poleHeight;
      const mast = new THREE.Group();
      mast.position.set(sx * (endOuter + 1.5), 11, 0);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.62, poleH, 8), darkSteelMat);
      shaft.position.y = poleH * 0.5;
      mast.add(shaft);
      const head = new THREE.Group();
      head.position.y = poleH;
      head.lookAt(0, 0, 0);
      head.add(new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.2, 0.75), darkSteelMat));
      head.add(new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.3, 0.22), emitterMat));
      mast.add(head);
      group.add(mast);
    }
  }

  return group;
}

export function buildStandsGroup(
  textures: StadiumTextures,
  profile: ClubStadiumProfile = SERIE_A_STADIUMS[0],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'stadium_stands';

  const northSpec = getStandSpecWithOffset(profile, 'north');
  const endSpec = getStandSpecWithOffset(profile, 'end');
  const southSpec = getStandSpecWithOffset(profile, 'south');
  const frontWallHeight = profile.stands.frontWallHeight;
  const roofStyle = profile.roof.style;

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteMap,
    roughness: 0.9,
    metalness: 0.05,
    envMapIntensity: 0.25,
  });
  const stepLipMat = new THREE.MeshStandardMaterial({
    color: 0x3b4452,
    roughness: 0.68,
    metalness: 0.22,
  });
  const aisleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.stands.aisleHex),
    roughness: 0.85,
    metalness: 0.08,
  });
  const tierBandMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.stands.tierBandHex),
    roughness: 0.56,
    metalness: 0.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.roof.steelHex),
    roughness: 0.36,
    metalness: 0.72,
    envMapIntensity: 0.9,
  });
  const fasciaMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.roof.fasciaHex),
    roughness: 0.42,
    metalness: 0.68,
    envMapIntensity: 0.85,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roofDeckMap,
    roughness: 0.62,
    metalness: 0.45,
  });
  const emitterMat = new THREE.MeshBasicMaterial({
    color: 0xf4f0e4,
  });
  const lightGlowMat = new THREE.SpriteMaterial({
    map: textures.glowMap,
    color: new THREE.Color(profile.atmosphere.poolHex),
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const northLen = (PITCH.halfLength + profile.pitch.runoffX + profile.stands.standOffset) * 2 + 2;
  const endLen = (PITCH.halfWidth + profile.pitch.runoffZ + profile.stands.standOffset) * 2 + 2;

  const hasNorthRoof = roofStyle !== 'open_bowl';
  const hasWestRoof =
    roofStyle === 'full_modern' ||
    roofStyle === 'full_dome' ||
    roofStyle === 'ribbed_modern' ||
    roofStyle === 'arch_truss' ||
    roofStyle === 'horseshoe_open';
  const hasEastRoof =
    roofStyle === 'full_modern' ||
    roofStyle === 'full_dome' ||
    roofStyle === 'ribbed_modern' ||
    roofStyle === 'arch_truss';

  const eastSpec: StandSpec =
    roofStyle === 'horseshoe_open'
      ? { ...endSpec, rows: Math.max(8, Math.floor(endSpec.rows * 0.45)) }
      : endSpec;

  const access = profile.interior.access;
  const vip = profile.interior.vipPress;
  const northTunnelX =
    access.tunnelSide === 'north_center'
      ? 0
      : access.tunnelSide === 'north_west'
        ? -26
        : access.tunnelSide === 'north_east'
          ? 26
          : null;
  const westTunnelX = access.tunnelSide === 'west_center' ? 0 : null;
  const eastTunnelX = access.tunnelSide === 'east_center' ? 0 : null;
  const southTunnelX = access.tunnelSide === 'south_west' ? -24 : null;

  // --- North (Far Main) Stand ---
  const northStand = new THREE.Group();
  northStand.name = 'stand_north';
  northStand.add(
    buildTerraceSection(
      northLen,
      northSpec,
      frontWallHeight,
      concreteMat,
      stepLipMat,
      aisleMat,
      tierBandMat,
      access.aisleSpacingNorth,
      northTunnelX,
      true,
    ),
  );
  if (hasNorthRoof) {
    const northRoofLen = roofStyle === 'partial_cantilever' ? northLen * 0.68 : northLen;
    northStand.add(
      buildRoofCanopy(
        northRoofLen,
        northSpec,
        frontWallHeight,
        profile,
        steelMat,
        deckMat,
        fasciaMat,
        emitterMat,
        lightGlowMat,
        11.5,
        true,
        roofStyle === 'arch_truss',
      ),
    );
  }
  if (vip.side === 'north') {
    northStand.add(buildVipAndPressBox(northLen, northSpec, frontWallHeight, profile));
  }
  group.add(northStand);

  // --- West (Left Behind-Goal) Stand ---
  const westStand = new THREE.Group();
  westStand.name = 'stand_west';
  westStand.rotation.y = Math.PI * 0.5;
  westStand.add(
    buildTerraceSection(
      endLen,
      endSpec,
      frontWallHeight,
      concreteMat,
      stepLipMat,
      aisleMat,
      tierBandMat,
      access.aisleSpacingEnd,
      westTunnelX,
      true,
    ),
  );
  if (hasWestRoof) {
    westStand.add(
      buildRoofCanopy(
        endLen,
        endSpec,
        frontWallHeight,
        profile,
        steelMat,
        deckMat,
        fasciaMat,
        emitterMat,
        lightGlowMat,
        11.0,
        true,
        false,
      ),
    );
  }
  if (vip.side === 'west') {
    westStand.add(buildVipAndPressBox(endLen, endSpec, frontWallHeight, profile));
  }
  group.add(westStand);

  // --- East (Right Behind-Goal) Stand ---
  const eastStand = new THREE.Group();
  eastStand.name = 'stand_east';
  eastStand.rotation.y = -Math.PI * 0.5;
  eastStand.add(
    buildTerraceSection(
      endLen,
      eastSpec,
      frontWallHeight,
      concreteMat,
      stepLipMat,
      aisleMat,
      tierBandMat,
      access.aisleSpacingEnd,
      eastTunnelX,
      true,
    ),
  );
  if (hasEastRoof) {
    eastStand.add(
      buildRoofCanopy(
        endLen,
        eastSpec,
        frontWallHeight,
        profile,
        steelMat,
        deckMat,
        fasciaMat,
        emitterMat,
        lightGlowMat,
        11.0,
        true,
        false,
      ),
    );
  }
  if (profile.roof.classicMonumentFacade) {
    eastStand.add(buildHistoricFacade(eastSpec, concreteMat));
  }
  if (vip.side === 'east') {
    eastStand.add(buildVipAndPressBox(endLen, eastSpec, frontWallHeight, profile));
  }
  group.add(eastStand);

  // --- South (Near Low Rim) ---
  const southStand = new THREE.Group();
  southStand.name = 'stand_south';
  southStand.rotation.y = Math.PI;
  southStand.add(
    buildTerraceSection(
      northLen,
      southSpec,
      frontWallHeight,
      concreteMat,
      stepLipMat,
      aisleMat,
      tierBandMat,
      access.aisleSpacingNorth,
      southTunnelX,
      false,
    ),
  );
  if (vip.side === 'south') {
    southStand.add(buildVipAndPressBox(northLen, southSpec, frontWallHeight, profile));
  }
  group.add(southStand);

  // Full arched dome roof crown (Ligga Arena) anchored strictly to real North/South wall bounds
  if (roofStyle === 'full_dome') {
    const northOuter = getStandOuterBounds(northSpec).outerOffset;
    const southOuter = getStandOuterBounds(southSpec).outerOffset;
    const endOuter = getStandOuterBounds(endSpec).outerOffset;
    group.add(
      buildFullDomeRoof(
        endOuter * 2 + 2.4,
        -northOuter - 1.2,
        southOuter + 1.2,
        northSpec.roofBackHeight + 0.6,
        deckMat,
        steelMat,
        fasciaMat,
      ),
    );
  }

  // Corner bastions & lighting rigs
  group.add(
    buildCornerInfill(
      profile,
      northSpec,
      endSpec,
      southSpec,
      concreteMat,
      steelMat,
      emitterMat,
      lightGlowMat,
    ),
  );

  // --- Dense Stylized Crowd (InstancedMesh: torso + head silhouettes, ZERO faces) ---
  const rng = createSeededRandom(73319 + profile.id.length * 31);
  const slots: CrowdSlot[] = [];

  northStand.updateMatrixWorld(true);
  westStand.updateMatrixWorld(true);
  eastStand.updateMatrixWorld(true);
  southStand.updateMatrixWorld(true);

  appendCrowdSlots(
    slots,
    northLen - 1.5,
    northSpec,
    frontWallHeight,
    profile.stands.crowdDensity,
    profile.crowdPalette,
    access.aisleSpacingNorth,
    northTunnelX !== null,
    northStand.matrixWorld,
    rng,
  );
  appendCrowdSlots(
    slots,
    endLen - 1.5,
    endSpec,
    frontWallHeight,
    profile.stands.crowdDensity,
    profile.crowdPalette,
    access.aisleSpacingEnd,
    westTunnelX !== null,
    westStand.matrixWorld,
    rng,
  );
  appendCrowdSlots(
    slots,
    endLen - 1.5,
    eastSpec,
    frontWallHeight,
    profile.stands.crowdDensity,
    profile.crowdPalette,
    access.aisleSpacingEnd,
    eastTunnelX !== null,
    eastStand.matrixWorld,
    rng,
  );
  appendCrowdSlots(
    slots,
    northLen - 1.5,
    southSpec,
    frontWallHeight,
    profile.stands.crowdDensity,
    profile.crowdPalette,
    access.aisleSpacingNorth,
    southTunnelX !== null,
    southStand.matrixWorld,
    rng,
  );

  const bodyGeo = new THREE.BoxGeometry(0.46, 0.56, 0.30);
  bodyGeo.translate(0, 0.34, 0);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.2,
  });

  const headGeo = new THREE.SphereGeometry(0.145, 7, 6);
  headGeo.translate(0, 0.77, 0.01);
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.0,
    envMapIntensity: 0.15,
  });

  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, slots.length);
  const heads = new THREE.InstancedMesh(headGeo, headMat, slots.length);
  bodies.name = 'crowd_torsos';
  heads.name = 'crowd_heads';

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(0, s.rotY, 0);
    dummy.scale.set(s.scaleX, s.scaleY, s.scaleZ);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    heads.setMatrixAt(i, dummy.matrix);

    color.setHex(s.bodyColor);
    bodies.setColorAt(i, color);
    color.setHex(s.headColor);
    heads.setColorAt(i, color);
  }

  bodies.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  bodies.computeBoundingSphere();
  heads.computeBoundingSphere();

  bodies.receiveShadow = true;
  heads.receiveShadow = true;
  group.add(bodies);
  group.add(heads);

  // Subtle atmospheric volumetric light haze cones angling from north roof edge (roofed stadiums)
  if (hasNorthRoof) {
    const hazeConeGeo = new THREE.ConeGeometry(20, 48, 20, 1, true);
    hazeConeGeo.translate(0, -24, 0);
    const hazeConeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(profile.atmosphere.poolHex),
      transparent: true,
      opacity: 0.03,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const coneZ = -northSpec.innerOffset + northSpec.roofOverhang - 0.6;
    const conePositions: Array<[number, number, number, number, number]> = [
      [-36, northSpec.roofFrontHeight - 0.5, coneZ, 0.55, -0.18],
      [0, northSpec.roofFrontHeight - 0.5, coneZ, 0.55, 0],
      [36, northSpec.roofFrontHeight - 0.5, coneZ, 0.55, 0.18],
    ];
    for (const [cx, cy, cz, rx, rz] of conePositions) {
      const cone = new THREE.Mesh(hazeConeGeo, hazeConeMat);
      cone.position.set(cx, cy, cz);
      cone.rotation.set(rx, 0, rz);
      group.add(cone);
    }
  }

  return group;
}
