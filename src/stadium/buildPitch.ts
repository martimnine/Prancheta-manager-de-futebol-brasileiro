import * as THREE from 'three';
import { PITCH, SURROUND } from './dimensions';
import { SERIE_A_STADIUMS, type ClubStadiumProfile } from './clubs';
import type { StadiumTextures } from './textures';

/**
 * Builds a composite 3D football goal (posts, crossbar, ground bar, rear stanchions,
 * curved tube supports, and translucent twine mesh net) grounded flush on y = 0.
 * Local origin is the midpoint of the goal line, opening facing +X.
 */
function buildGoal(
  netMap: THREE.CanvasTexture,
  postMat: THREE.MeshStandardMaterial,
  stanchionMat: THREE.MeshStandardMaterial,
  netMat: THREE.MeshStandardMaterial,
  groundShadowMat: THREE.MeshBasicMaterial,
  goalStyle: ClubStadiumProfile['interior']['goalDetail']['style'],
  postThickness: number,
): THREE.Group {
  const goal = new THREE.Group();
  const halfW = PITCH.goalWidth * 0.5;
  const h = PITCH.goalHeight;
  const d = goalStyle === 'deep_tension' ? PITCH.goalDepth + 0.45 : PITCH.goalDepth;
  const r = postThickness;

  // Front vertical posts
  const postGeo = new THREE.CylinderGeometry(r, r, h, 14);
  for (const side of [-1, 1] as const) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(0, h * 0.5, side * halfW);
    post.castShadow = true;
    post.receiveShadow = true;
    goal.add(post);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.45, r * 1.65, 0.08, 12),
      stanchionMat,
    );
    collar.position.set(0, 0.04, side * halfW);
    goal.add(collar);
  }

  // Front crossbar
  const crossbarGeo = new THREE.CylinderGeometry(r, r, PITCH.goalWidth + r * 2, 14);
  crossbarGeo.rotateX(Math.PI * 0.5);
  const crossbar = new THREE.Mesh(crossbarGeo, postMat);
  crossbar.position.set(0, h, 0);
  crossbar.castShadow = true;
  crossbar.receiveShadow = true;
  goal.add(crossbar);

  // Rear support stanchion geometry varies per club stadium
  const sr = r * 0.58;
  for (const side of [-1, 1] as const) {
    const z = side * halfW;
    let pts: THREE.Vector3[];
    if (goalStyle === 'modern_box') {
      pts = [
        new THREE.Vector3(0, h, z),
        new THREE.Vector3(-d, h, z),
        new THREE.Vector3(-d, 0.06, z),
      ];
    } else if (goalStyle === 'deep_tension') {
      pts = [
        new THREE.Vector3(0, h, z),
        new THREE.Vector3(-d * 0.92, h * 0.99, z),
        new THREE.Vector3(-d * 1.18, h * 1.02, z),
      ];
      // Tall external rear tension pole
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(sr * 0.9, sr * 1.1, h * 1.06, 8),
        stanchionMat,
      );
      pole.position.set(-d * 1.18, h * 0.53, z);
      goal.add(pole);
    } else if (goalStyle === 'angled_stanchion') {
      pts = [
        new THREE.Vector3(0, h, z),
        new THREE.Vector3(-d * 0.55, h * 0.98, z),
        new THREE.Vector3(-d, 0.06, z),
      ];
    } else {
      // classic_d
      pts = [
        new THREE.Vector3(0, h, z),
        new THREE.Vector3(-d * 0.78, h * 0.96, z),
        new THREE.Vector3(-d * 0.98, h * 0.65, z),
        new THREE.Vector3(-d, 0.06, z),
      ];
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, sr, 8, false), stanchionMat);
    tube.castShadow = true;
    goal.add(tube);
  }

  // Rear ground bar & top tension bar
  const rearBarGeo = new THREE.CylinderGeometry(sr, sr, PITCH.goalWidth, 8);
  rearBarGeo.rotateX(Math.PI * 0.5);
  const rearGroundBar = new THREE.Mesh(rearBarGeo, stanchionMat);
  rearGroundBar.position.set(-d, 0.05, 0);
  goal.add(rearGroundBar);

  const rearTopBar = new THREE.Mesh(rearBarGeo, stanchionMat);
  rearTopBar.position.set(-d * (goalStyle === 'modern_box' ? 0.98 : 0.88), h * 0.94, 0);
  goal.add(rearTopBar);

  // Side ground bars
  const sideBarGeo = new THREE.CylinderGeometry(sr, sr, d, 8);
  sideBarGeo.rotateZ(Math.PI * 0.5);
  for (const side of [-1, 1] as const) {
    const bar = new THREE.Mesh(sideBarGeo, stanchionMat);
    bar.position.set(-d * 0.5, 0.05, side * halfW);
    goal.add(bar);
  }

  // Soft translucent mesh nets (back, top, left, right)
  const backNetGeo = new THREE.PlaneGeometry(PITCH.goalWidth, h * 0.98, 12, 6);
  const posAttr = backNetGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const nx = posAttr.getX(i) / halfW;
    const ny = posAttr.getY(i) / (h * 0.5);
    const sagAmp = goalStyle === 'modern_box' || goalStyle === 'deep_tension' ? 0.06 : 0.16;
    const bulge = (1 - nx * nx * 0.4) * (1 - Math.abs(ny) * 0.55) * sagAmp;
    posAttr.setZ(i, -bulge);
  }
  backNetGeo.computeVertexNormals();
  const backNet = new THREE.Mesh(backNetGeo, netMat);
  backNet.rotation.y = Math.PI * 0.5;
  backNet.position.set(-d * 0.96, h * 0.49, 0);
  goal.add(backNet);

  const topNetGeo = new THREE.PlaneGeometry(d * 0.94, PITCH.goalWidth);
  const topNet = new THREE.Mesh(topNetGeo, netMat);
  topNet.rotation.x = Math.PI * 0.5;
  topNet.position.set(-d * 0.47, h * 0.97, 0);
  goal.add(topNet);

  const sideNetGeo = new THREE.PlaneGeometry(d * 0.95, h * 0.97);
  const leftSideNet = new THREE.Mesh(sideNetGeo, netMat);
  leftSideNet.position.set(-d * 0.48, h * 0.485, -halfW);
  goal.add(leftSideNet);

  const rightSideNet = new THREE.Mesh(sideNetGeo, netMat);
  rightSideNet.position.set(-d * 0.48, h * 0.485, halfW);
  goal.add(rightSideNet);

  // Subtle ambient contact shadow underneath the goal mouth/net area
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(d * 1.45, PITCH.goalWidth + 1.2),
    groundShadowMat,
  );
  shadowPlane.rotation.x = -Math.PI * 0.5;
  shadowPlane.position.set(-d * 0.45, 0.012, 0);
  goal.add(shadowPlane);

  void netMap;
  return goal;
}

/**
 * Builds a sleek composite dark-glass dugout / team bench shelter along the far touchline.
 */
function buildDugout(
  frameMat: THREE.MeshStandardMaterial,
  glassMat: THREE.MeshStandardMaterial,
  seatMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const dugout = new THREE.Group();
  const w = 9.2;
  const h = 2.05;
  const d = 1.9;

  // Low concrete base plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), frameMat);
  base.position.set(0, 0.08, 0);
  dugout.add(base);

  // Rear dark metallic panel & curved roof canopy
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.16, 0.12), frameMat);
  back.position.set(0, h * 0.5, -d * 0.5 + 0.06);
  back.castShadow = true;
  dugout.add(back);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.1, d + 0.2), frameMat);
  roof.position.set(0, h, 0.06);
  roof.castShadow = true;
  dugout.add(roof);

  // Tinted acrylic side shields
  const sideGeo = new THREE.BoxGeometry(0.08, h - 0.22, d);
  for (const s of [-1, 1] as const) {
    const shield = new THREE.Mesh(sideGeo, glassMat);
    shield.position.set(s * (w * 0.5 - 0.04), h * 0.5, 0);
    dugout.add(shield);
  }

  // Row of subtle dark seats inside the shelter
  const seatGeo = new THREE.BoxGeometry(0.55, 0.42, 0.45);
  const count = 9;
  for (let i = 0; i < count; i++) {
    const x = -w * 0.42 + (i / (count - 1)) * w * 0.84;
    const seat = new THREE.Mesh(seatGeo, seatMat);
    seat.position.set(x, 0.45, -0.35);
    dugout.add(seat);
  }

  return dugout;
}

/**
 * Builds a slender corner flag pole with a grounded socket and soft pennant.
 */
function buildCornerFlag(
  poleMat: THREE.MeshStandardMaterial,
  flagMat: THREE.MeshStandardMaterial,
  angleY: number,
  shapeType: ClubStadiumProfile['interior']['cornerFlag']['shape'],
  poleHeight: number,
): THREE.Group {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.06, 8), poleMat);
  base.position.y = 0.03;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, poleHeight, 8), poleMat);
  pole.position.y = poleHeight * 0.5;
  pole.castShadow = true;
  group.add(pole);

  const flagShape = new THREE.Shape();
  if (shapeType === 'rectangle') {
    flagShape.moveTo(0, 0.16);
    flagShape.lineTo(0.46, 0.16);
    flagShape.lineTo(0.46, -0.14);
    flagShape.lineTo(0, -0.14);
  } else if (shapeType === 'split_tail') {
    flagShape.moveTo(0, 0.16);
    flagShape.lineTo(0.48, 0.12);
    flagShape.lineTo(0.32, 0.01);
    flagShape.lineTo(0.48, -0.12);
    flagShape.lineTo(0, -0.14);
  } else {
    flagShape.moveTo(0, 0.16);
    flagShape.lineTo(0.46, 0.04);
    flagShape.lineTo(0, -0.14);
  }
  flagShape.closePath();
  const flagMesh = new THREE.Mesh(new THREE.ShapeGeometry(flagShape), flagMat);
  flagMesh.position.set(0.02, poleHeight - 0.17, 0);
  flagMesh.rotation.y = angleY;
  group.add(flagMesh);

  return group;
}

export function buildPitchGroup(
  textures: StadiumTextures,
  profile: ClubStadiumProfile = SERIE_A_STADIUMS[0],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'pitch_assembly';

  const runoffX = profile.pitch.runoffX;
  const runoffZ = profile.pitch.runoffZ;
  const boardX = PITCH.halfLength + runoffX;
  const boardZ = PITCH.halfWidth + runoffZ;
  const totalW = PITCH.length + runoffX * 2;
  const totalH = PITCH.width + runoffZ * 2;

  // Separate group for turf, white lines, goals & corner flags so Shell-Only mode can hide it cleanly
  const playSurface = new THREE.Group();
  playSurface.name = 'pitch_play_surface';
  group.add(playSurface);

  // Main pitch & runoff turf plane
  const pitchMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pitchMap,
    bumpMap: textures.pitchBump,
    bumpScale: 0.04,
    roughnessMap: textures.pitchRoughness,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.35,
  });
  const pitchGeo = new THREE.PlaneGeometry(totalW, totalH, 1, 1);
  pitchGeo.rotateX(-Math.PI * 0.5);
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.receiveShadow = true;
  pitchMesh.position.y = 0;
  playSurface.add(pitchMesh);

  // Dark matte concrete / synthetic apron extending under the stands (eliminates edge gaps)
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    map: textures.concreteMap,
    roughness: 0.88,
    metalness: 0.06,
    envMapIntensity: 0.25,
  });
  const apronGeo = new THREE.PlaneGeometry(totalW + 120, totalH + 120);
  apronGeo.rotateX(-Math.PI * 0.5);
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.position.y = SURROUND.apronY;
  apronMesh.receiveShadow = true;
  group.add(apronMesh);

  // Vast twilight ground plane fading into horizon fog
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: 0x0d131c,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.1,
  });
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), outerGroundMat);
  outerGround.rotation.x = -Math.PI * 0.5;
  outerGround.position.y = -0.15;
  group.add(outerGround);

  // Subtle recessed drainage channel frame around the turf perimeter
  const edgeTrimMat = new THREE.MeshStandardMaterial({
    color: 0x12161d,
    roughness: 0.65,
    metalness: 0.25,
  });
  const boardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.ledBoardMap,
    roughness: 0.42,
    metalness: 0.35,
    emissive: new THREE.Color(profile.boards.glowHex),
    emissiveIntensity: 0.38,
  });
  const boardCapMat = new THREE.MeshStandardMaterial({
    color: 0x2f3b4d,
    roughness: 0.38,
    metalness: 0.55,
  });

  const boardCfg = profile.interior.boards;
  const boardH = boardCfg.height;
  const tunnelSide = profile.interior.access.tunnelSide;

  // Perimeter LED boards with per-club heights & patterns (strictly zero text/ads)
  const addBoardRun = (length: number, x: number, z: number, rotY: number, isDoubleEligible = true) => {
    const run = new THREE.Group();
    run.position.set(x, 0, z);
    run.rotation.y = rotY;

    if (boardCfg.pattern === 'segmented_blocks') {
      const bayCount = Math.max(3, Math.floor(length / 13.5));
      const gap = 1.1;
      const segW = (length - gap * (bayCount - 1)) / bayCount;
      for (let i = 0; i < bayCount; i++) {
        const bx = -length * 0.5 + segW * 0.5 + i * (segW + gap);
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(segW, boardH, SURROUND.boardThickness),
          boardMat,
        );
        body.position.set(bx, boardH * 0.5, 0);
        body.castShadow = true;
        body.receiveShadow = true;
        run.add(body);

        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(segW + 0.04, 0.06, SURROUND.boardThickness + 0.06),
          boardCapMat,
        );
        cap.position.set(bx, boardH + 0.03, 0);
        run.add(cap);
      }
    } else {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(length, boardH, SURROUND.boardThickness),
        boardMat,
      );
      body.position.y = boardH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      run.add(body);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(length + 0.04, 0.06, SURROUND.boardThickness + 0.06),
        boardCapMat,
      );
      cap.position.y = boardH + 0.03;
      run.add(cap);

      // Optional stacked upper ribbon for modern dual-tier LED boards
      if ((boardCfg.doubleTier || boardCfg.pattern === 'double_ribbon') && isDoubleEligible) {
        const upper = new THREE.Mesh(
          new THREE.BoxGeometry(length - 0.6, boardH * 0.55, 0.24),
          boardMat,
        );
        upper.position.set(0, boardH + 0.56, -0.58);
        run.add(upper);
      }
    }

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(length + 0.1, 0.08, SURROUND.boardThickness + 0.35),
      edgeTrimMat,
    );
    plinth.position.y = 0.04;
    run.add(plinth);

    group.add(run);
  };

  // North (far) board splits where tunnel opens on North
  if (tunnelSide === 'north_center') {
    const segLen = boardX - 4.4;
    addBoardRun(segLen, -boardX + segLen * 0.5, -boardZ, 0);
    addBoardRun(segLen, boardX - segLen * 0.5, -boardZ, 0);
  } else if (tunnelSide === 'north_west') {
    addBoardRun(boardX * 0.42, -boardX + boardX * 0.21, -boardZ, 0);
    addBoardRun(boardX * 1.4, boardX - boardX * 0.7, -boardZ, 0);
  } else if (tunnelSide === 'north_east') {
    addBoardRun(boardX * 1.4, -boardX + boardX * 0.7, -boardZ, 0);
    addBoardRun(boardX * 0.42, boardX - boardX * 0.21, -boardZ, 0);
  } else {
    addBoardRun(boardX * 2, 0, -boardZ, 0);
  }

  // South (near) run
  addBoardRun(boardX * 2, 0, boardZ, Math.PI, false);
  // West (left) and East (right) behind-goal runs
  addBoardRun(boardZ * 2, -boardX, 0, Math.PI * 0.5);
  addBoardRun(boardZ * 2, boardX, 0, -Math.PI * 0.5);

  // Angled corner board wraps on modern corner_angled arenas
  if (boardCfg.pattern === 'corner_angled') {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const angRun = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, boardH, SURROUND.boardThickness),
        boardMat,
      );
      angRun.position.set(sx * (boardX - 1.9), boardH * 0.5, sz * (boardZ - 1.9));
      angRun.rotation.y = (sx * sz > 0 ? -Math.PI : Math.PI) * 0.25;
      group.add(angRun);
    }
  }

  // Composite 3D goals at West (-X) and East (+X) goal lines (hidden in Shell-Only mode)
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xe6ece8,
    roughness: 0.28,
    metalness: 0.35,
  });
  const stanchionMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ae,
    roughness: 0.38,
    metalness: 0.65,
  });
  const netMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.interior.goalDetail.netTintHex),
    map: textures.netMap,
    transparent: true,
    opacity: 0.68,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const goalShadowMat = new THREE.MeshBasicMaterial({
    color: 0x09110c,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const leftGoal = buildGoal(
    textures.netMap,
    postMat,
    stanchionMat,
    netMat,
    goalShadowMat,
    profile.interior.goalDetail.style,
    profile.interior.goalDetail.postThickness,
  );
  leftGoal.position.set(-PITCH.halfLength, 0, 0);
  playSurface.add(leftGoal);

  const rightGoal = buildGoal(
    textures.netMap,
    postMat,
    stanchionMat,
    netMat,
    goalShadowMat,
    profile.interior.goalDetail.style,
    profile.interior.goalDetail.postThickness,
  );
  rightGoal.rotation.y = Math.PI;
  rightGoal.position.set(PITCH.halfLength, 0, 0);
  playSurface.add(rightGoal);

  // Corner flags tailored per club
  const flagPoleMat = new THREE.MeshStandardMaterial({
    color: 0xd8dfe6,
    roughness: 0.35,
    metalness: 0.2,
  });
  const flagClothMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.interior.cornerFlag.colorHex),
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const corners: Array<[number, number, number]> = [
    [-PITCH.halfLength, -PITCH.halfWidth, 0.35],
    [PITCH.halfLength, -PITCH.halfWidth, 2.7],
    [PITCH.halfLength, PITCH.halfWidth, -2.5],
    [-PITCH.halfLength, PITCH.halfWidth, -0.5],
  ];
  for (const [cx, cz, ang] of corners) {
    const flag = buildCornerFlag(
      flagPoleMat,
      flagClothMat,
      ang,
      profile.interior.cornerFlag.shape,
      profile.interior.cornerFlag.poleHeight,
    );
    flag.position.set(cx, 0, cz);
    playSurface.add(flag);
  }

  // Team dugout shelters positioned per club access pattern
  const dugoutFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e2630,
    roughness: 0.45,
    metalness: 0.65,
  });
  const dugoutGlassMat = new THREE.MeshStandardMaterial({
    color: 0x7088a6,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const dugoutSeatMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.primaryHex).multiplyScalar(0.55),
    roughness: 0.72,
    metalness: 0.08,
  });
  const dugoutPos = profile.interior.access.dugoutsPosition;
  const dugoutXs: [number, number] =
    dugoutPos === 'north_west'
      ? [-24, -12]
      : dugoutPos === 'north_east'
        ? [12, 24]
        : [-11.5, 11.5];
  for (const dx of dugoutXs) {
    const dugout = buildDugout(dugoutFrameMat, dugoutGlassMat, dugoutSeatMat);
    dugout.position.set(dx, 0, -PITCH.halfWidth - 3.6);
    playSurface.add(dugout);
  }

  return group;
}
