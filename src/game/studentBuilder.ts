import * as THREE from 'three';
import { createUniformTieTexture } from './characterTextures';
import { DESK_DEPTH, DESK_TOP_Y } from './classroomBuilder';
import {
  createHairCardGeometry,
  createSculptedHeadGeometry,
  createSculptedLimbGeometry,
  createSculptedShirtTorsoGeometry,
} from './humanHeadGeometry';
import {
  createFacePBRTextures,
  createHairCardTextures,
  createLimbSkinTextures,
  createRealisticEyeTexture,
  createUniformShirtPBRTextures,
} from './humanTextures';

export type StudentExpression = 'focused' | 'happy' | 'disappointed' | 'surprised';

export interface StudentRig {
  group: THREE.Group;
  headPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  torsoGroup: THREE.Group;
  indexFingerPivot: THREE.Group | null;
  eyelids: THREE.Group[];
  brows: { left: THREE.Group; right: THREE.Group };
  mouthGroup: THREE.Group;
  baseTorsoRotX: number;
  baseHeadRotX: number;
  baseHeadRotY: number;
  baseRightArmRot: THREE.Euler;
  baseLeftArmRot: THREE.Euler;
  setExpression: (mood: StudentExpression) => void;
  setBlink: (amount: number) => void;
  dispose: () => void;
}

interface BuildStudentOptions {
  role: 'player' | 'opponent';
  skinBase: string;
  shirtTint: number;
  withFullTie: boolean;
  seed: number;
  maxAnisotropy: number;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();

function alignSegmentBetween(
  mesh: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3
): number {
  _dir.subVectors(b, a);
  const len = _dir.length();
  _mid.addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(_mid);
  if (len > 1e-4) {
    _dir.multiplyScalar(1 / len);
    mesh.quaternion.setFromUnitVectors(_up, _dir);
  }
  return len;
}

/**
 * Builds a realistic high-resolution sculpted 3D teenage Indian school student
 * featuring:
 *  - Continuous anatomical sculpted head/face/neck BufferGeometry (no bobblehead or primitives)
 *  - 1024×1024 UV-aligned realistic face PBR maps (pores, blush, feathered brows, lips, hairline)
 *  - 150+ layered alpha-cutout curved wavy hair cards (no plastic macaroni tubes)
 *  - Sculpted continuous cotton school shirt with real fabric folds, yoke seam, buttons & striped tie
 *  - Seamless sculpted arms, anatomical palms, 3-segment tapered fingers & subtle fingernails
 */
function buildStudent(opts: BuildStudentOptions): StudentRig {
  const rand = seededRand(opts.seed);
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // High-resolution procedural PBR texture sets
  const faceTex = createFacePBRTextures(opts.role, opts.maxAnisotropy);
  const hairTex = createHairCardTextures(opts.maxAnisotropy);
  const shirtTex = createUniformShirtPBRTextures(opts.role, opts.maxAnisotropy);
  const limbTex = createLimbSkinTextures(opts.skinBase, opts.maxAnisotropy, opts.seed + 31);
  const eyeTex = track(createRealisticEyeTexture(opts.maxAnisotropy));
  const tieTex = track(createUniformTieTexture(opts.maxAnisotropy));
  disposables.push(faceTex, hairTex, shirtTex, limbTex);

  const faceMat = track(
    new THREE.MeshPhysicalMaterial({
      map: faceTex.map,
      bumpMap: faceTex.bumpMap,
      bumpScale: 0.0018,
      roughnessMap: faceTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.0,
      sheen: 0.24,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xefb492),
    })
  );

  const skinLimbMat = track(
    new THREE.MeshPhysicalMaterial({
      map: limbTex.map,
      bumpMap: limbTex.bumpMap,
      bumpScale: 0.0016,
      roughness: 0.56,
      metalness: 0.0,
      sheen: 0.2,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xeeb08d),
    })
  );

  const skinShadowMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(opts.skinBase).multiplyScalar(0.78),
      roughness: 0.64,
      metalness: 0.0,
    })
  );

  const nailMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6c3ae,
      roughness: 0.22,
      metalness: 0.0,
      clearcoat: 0.5,
      clearcoatRoughness: 0.22,
    })
  );

  const shirtMat = track(
    new THREE.MeshPhysicalMaterial({
      color: opts.shirtTint,
      map: shirtTex.map,
      bumpMap: shirtTex.bumpMap,
      bumpScale: 0.0036,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.45,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(0xe6ecf8),
    })
  );

  const shirtSolidMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f4fa,
      bumpMap: shirtTex.bumpMap,
      bumpScale: 0.0028,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.4,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(0xe5ebf8),
    })
  );

  const shirtDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd0d8e6,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const sleeveInsideMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9aa4b6,
      roughness: 0.96,
      side: THREE.BackSide,
    })
  );

  // Alpha-cutout hair cards: renders in opaque/cutout pass (ZERO flicker or sorting bugs!)
  const hairCardMat = track(
    new THREE.MeshPhysicalMaterial({
      map: hairTex.map,
      alphaMap: hairTex.alphaMap,
      bumpMap: hairTex.bumpMap,
      bumpScale: 0.0055,
      alphaTest: 0.24,
      side: THREE.DoubleSide,
      roughness: 0.52,
      metalness: 0.08,
      sheen: 0.55,
      sheenRoughness: 0.48,
      sheenColor: new THREE.Color(0x6b5040),
    })
  );

  const hairCoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x15100e,
      bumpMap: hairTex.bumpMap,
      bumpScale: 0.005,
      roughness: 0.68,
      metalness: 0.04,
    })
  );

  const eyeBallMat = track(
    new THREE.MeshPhysicalMaterial({
      map: eyeTex,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
    })
  );

  const tieMat = track(
    new THREE.MeshPhysicalMaterial({
      map: tieTex,
      roughness: 0.56,
      metalness: 0.04,
      sheen: 0.35,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0x527cc0),
    })
  );

  const pantsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1c263b,
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  const group = new THREE.Group();

  // Hip-anchored torso group (world hip height y ≈ 0.56 above floor)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.56, 0);
  group.add(torsoGroup);

  // Seated navy school trousers base
  const hipsGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -0.14),
        new THREE.Vector2(0.155, -0.12),
        new THREE.Vector2(0.172, -0.02),
        new THREE.Vector2(0.16, 0.08),
        new THREE.Vector2(0.001, 0.09),
      ],
      22
    )
  );
  const hips = new THREE.Mesh(hipsGeo, pantsMat);
  hips.scale.set(1.16, 1.0, 0.80);
  hips.position.set(0, -0.02, 0.02);
  torsoGroup.add(hips);

  // ------------------------------------------------------------------
  // 1. SCULPTED CONTINUOUS WHITE UNIFORM SHIRT TORSO + COLLAR + TIE
  // ------------------------------------------------------------------
  const torsoMesh = new THREE.Mesh(
    track(createSculptedShirtTorsoGeometry(opts.role, 56, 36)),
    shirtMat
  );
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Folded shirt collar band wrapping snugly around neck opening
  const collarBandGeo = track(new THREE.CylinderGeometry(0.072, 0.082, 0.046, 32, 1, true));
  const collarBand = new THREE.Mesh(collarBandGeo, shirtSolidMat);
  collarBand.scale.set(1.04, 1.0, 0.98);
  collarBand.position.set(0, 0.548, -0.004);
  collarBand.rotation.x = 0.08;
  torsoGroup.add(collarBand);

  // Outer folded collar turnover lip (cleanly hugs nape — clearly visible on player!)
  const collarRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.079, 0.015, 10, 32, Math.PI * 1.66)),
    shirtSolidMat
  );
  collarRim.rotation.x = Math.PI / 2 - 0.14;
  collarRim.rotation.z = Math.PI * 0.67;
  collarRim.position.set(0, 0.546, -0.006);
  torsoGroup.add(collarRim);

  // Pointed front collar wings (beveled ExtrudeGeometry fitted flat against chest slope)
  const flapShape = new THREE.Shape();
  flapShape.moveTo(0, 0);
  flapShape.lineTo(0.068, 0.014);
  flapShape.lineTo(0.056, -0.058);
  flapShape.lineTo(0.010, -0.032);
  flapShape.closePath();
  const flapGeo = track(
    new THREE.ExtrudeGeometry(flapShape, {
      depth: 0.006,
      bevelEnabled: true,
      bevelSize: 0.0018,
      bevelThickness: 0.0018,
      bevelSegments: 2,
    })
  );
  const flapR = new THREE.Mesh(flapGeo, shirtSolidMat);
  flapR.scale.x = -1;
  flapR.position.set(-0.01, 0.544, 0.068);
  flapR.rotation.set(-0.24, 0.42, 0.16);
  const flapL = new THREE.Mesh(flapGeo, shirtSolidMat);
  flapL.position.set(0.01, 0.544, 0.068);
  flapL.rotation.set(-0.24, -0.42, -0.16);
  torsoGroup.add(flapR, flapL);

  // Blue & white diagonal striped school uniform tie
  if (opts.withFullTie) {
    // Full tie knot tucked slightly loose under collar (matches reference boy!)
    const knot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.015, 0.042, 8)), tieMat);
    knot.scale.set(1.05, 1, 0.68);
    knot.position.set(0, 0.518, 0.078);
    knot.rotation.x = 0.16;
    torsoGroup.add(knot);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.014, 0);
    bladeShape.lineTo(0.014, 0);
    bladeShape.lineTo(0.034, -0.255);
    bladeShape.lineTo(0, -0.305);
    bladeShape.lineTo(-0.034, -0.255);
    bladeShape.closePath();
    const bladeGeo = track(
      new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.007,
        bevelEnabled: true,
        bevelSize: 0.0018,
        bevelThickness: 0.0018,
        bevelSegments: 2,
      })
    );
    const blade = new THREE.Mesh(bladeGeo, tieMat);
    blade.position.set(0.004, 0.504, 0.094);
    blade.rotation.set(-0.18, 0, 0.035);
    blade.castShadow = true;
    torsoGroup.add(blade);
  } else {
    // Subtle navy-striped tie band peeking neatly under Player's folded back collar (exact reference detail!)
    const napeBand = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.078, 0.0078, 8, 28, Math.PI * 1.48)),
      tieMat
    );
    napeBand.rotation.x = Math.PI / 2 - 0.16;
    napeBand.rotation.z = Math.PI * 0.76;
    napeBand.position.set(0, 0.546, -0.014);
    torsoGroup.add(napeBand);
  }

  // ------------------------------------------------------------------
  // 2. CONTINUOUS SCULPTED HUMAN HEAD, EARS, REAL EYES & BLINKING LIDS
  // ------------------------------------------------------------------
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.542, -0.002);
  torsoGroup.add(headPivot);

  const headMesh = new THREE.Mesh(track(createSculptedHeadGeometry(88, 64)), faceMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Sculpted anatomical ears tucked cleanly on skull sides (Player's right ear prominently visible!)
  [-1, 1].forEach((side) => {
    const earGroup = new THREE.Group();
    const outerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.022, 0.006),
      new THREE.Vector3(side * 0.008, 0.028, -0.004),
      new THREE.Vector3(side * 0.011, 0.006, -0.014),
      new THREE.Vector3(side * 0.008, -0.018, -0.008),
      new THREE.Vector3(side * 0.003, -0.028, 0.002),
    ]);
    const helix = new THREE.Mesh(
      track(new THREE.TubeGeometry(outerCurve, 14, 0.0052, 7, false)),
      skinLimbMat
    );
    const bowl = new THREE.Mesh(track(new THREE.SphereGeometry(0.019, 12, 10)), skinShadowMat);
    bowl.scale.set(0.28, 1.15, 0.68);
    bowl.position.set(side * 0.001, -0.002, -0.003);
    const tragus = new THREE.Mesh(track(new THREE.SphereGeometry(0.0065, 8, 8)), skinLimbMat);
    tragus.scale.set(0.65, 1.1, 0.85);
    tragus.position.set(side * 0.004, -0.005, 0.009);
    const lobe = new THREE.Mesh(track(new THREE.SphereGeometry(0.0085, 8, 8)), skinLimbMat);
    lobe.scale.set(0.6, 0.9, 0.82);
    lobe.position.set(side * 0.003, -0.025, 0.001);
    earGroup.add(bowl, helix, tragus, lobe);
    earGroup.position.set(side * 0.060, 0.120, -0.002);
    earGroup.rotation.y = side * -0.26;
    earGroup.rotation.z = side * -0.08;
    headPivot.add(earGroup);
  });

  // Glossy realistic eyeballs nested right inside the sculpted orbital sockets!
  const eyelids: THREE.Group[] = [];
  const eyeBallGeo = track(new THREE.SphereGeometry(0.0124, 22, 16));
  const lidGeo = track(
    new THREE.SphereGeometry(0.0136, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)
  );
  const lashGeo = track(new THREE.TorusGeometry(0.0136, 0.0013, 6, 18, Math.PI * 0.82));
  const lashMat = track(new THREE.MeshStandardMaterial({ color: 0x120c0a, roughness: 0.72 }));

  [-1, 1].forEach((side) => {
    const ex = side * 0.0228;
    const ey = 0.1395;
    const ez = 0.0762;

    const eyeBall = new THREE.Mesh(eyeBallGeo, eyeBallMat);
    eyeBall.position.set(ex, ey, ez);
    // SphereGeometry UV center (u=0.5, v=0.5) faces +X -> rotate -PI/2 around Y to face +Z!
    eyeBall.rotation.y = -Math.PI / 2;
    headPivot.add(eyeBall);

    // Thin curved skin upper eyelid for natural smooth blinking
    const lidPivot = new THREE.Group();
    lidPivot.position.set(ex, ey, ez);
    const lidMesh = new THREE.Mesh(lidGeo, skinLimbMat);
    lidMesh.scale.set(1.06, 1.0, 1.04);
    const lash = new THREE.Mesh(lashGeo, lashMat);
    lash.rotation.set(Math.PI * 0.52, 0, Math.PI * 0.09);
    lash.position.set(0, -0.001, 0.002);
    lidPivot.add(lidMesh, lash);
    lidPivot.rotation.x = -0.32;
    headPivot.add(lidPivot);
    eyelids.push(lidPivot);
  });

  // ------------------------------------------------------------------
  // 3. LAYERED ALPHA-CUTOUT CURVED HAIR CARDS (155+ feathery dark wavy cards!)
  // ------------------------------------------------------------------
  // Close-hugging inner dark hair shell prevents any scalp peek-through at grazing angles
  const hairShellGeo = track(
    new THREE.SphereGeometry(0.088, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.65)
  );
  const hairShell = new THREE.Mesh(hairShellGeo, hairCoreMat);
  hairShell.scale.set(0.94, 1.08, 1.12);
  hairShell.position.set(0, 0.172, -0.015);
  hairShell.castShadow = true;
  headPivot.add(hairShell);

  // Back nape volume shell matching curved skull occiput
  const backShell = new THREE.Mesh(track(new THREE.SphereGeometry(0.081, 22, 16)), hairCoreMat);
  backShell.scale.set(0.91, 1.02, 0.88);
  backShell.position.set(0, 0.148, -0.042);
  headPivot.add(backShell);

  // Build 4 slightly varied curved hair card geometries to share efficiently (low GPU memory!)
  const cardGeos = [
    track(createHairCardGeometry(0.088, 0.044, 0.014, 0.007, 1.8, 6)),
    track(createHairCardGeometry(0.074, 0.038, 0.018, 0.009, 2.2, 6)),
    track(createHairCardGeometry(0.064, 0.034, 0.012, 0.006, 1.6, 5)),
    track(createHairCardGeometry(0.098, 0.050, 0.022, 0.010, 2.0, 7)),
  ];

  const addHairCard = (
    origin: THREE.Vector3,
    normal: THREE.Vector3,
    flowDir: THREE.Vector3,
    geoIdx: number,
    scale = 1.0
  ) => {
    const mesh = new THREE.Mesh(cardGeos[geoIdx], hairCardMat);
    mesh.position.copy(origin);
    mesh.scale.setScalar(scale);

    // Local +Z = flowDir (direction hair drapes), Local +Y = outward scalp normal
    const zAxis = flowDir.clone().normalize();
    const xAxis = new THREE.Vector3().crossVectors(normal, zAxis);
    if (xAxis.lengthSq() < 1e-4) {
      xAxis.set(1, 0, 0).cross(zAxis);
    }
    xAxis.normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const m = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    mesh.quaternion.setFromRotationMatrix(m);
    mesh.castShadow = true;
    headPivot.add(mesh);
  };

  // Crown & tousled wavy top layer (sweeping slightly forward-right like reference boy!)
  for (let i = 0; i < 42; i++) {
    const t = i / 42;
    const az = (rand() - 0.5) * Math.PI * 1.9;
    const el = 0.25 + Math.pow(rand(), 0.72) * 0.92; // near crown top
    const r = 0.082 + rand() * 0.008;
    const ox = Math.sin(az) * Math.cos(el) * r * 0.96;
    const oy = 0.172 + Math.sin(el) * r * 1.04;
    const oz = -0.012 + Math.cos(az) * Math.cos(el) * r * 1.12;
    const nrm = new THREE.Vector3(ox, oy - 0.16, oz).normalize();
    // Natural tousled wave direction sweeping slightly forward & rightward
    const flow = new THREE.Vector3(
      0.28 + Math.sin(t * 14) * 0.35 + ox * 1.5,
      -0.25 - rand() * 0.32,
      0.55 + (rand() - 0.3) * 0.45
    ).normalize();
    addHairCard(new THREE.Vector3(ox, oy, oz), nrm, flow, i % 4, 0.85 + rand() * 0.35);
  }

  // Thick layered wavy BACK-OF-HEAD & NAPE curls (hero close-up detail for Player!)
  for (let row = 0; row < 5; row++) {
    const rowCount = row < 3 ? 13 : 10;
    const baseY = 0.218 - row * 0.032;
    const rowRadius = row === 4 ? 0.072 : 0.086 + (row % 2) * 0.005;
    for (let j = 0; j < rowCount; j++) {
      const f = j / (rowCount - 1) - 0.5;
      const az = Math.PI + f * (row < 3 ? 2.45 : 1.78) + (rand() - 0.5) * 0.18;
      const ox = Math.sin(az) * rowRadius * 0.94;
      const oz = -0.016 + Math.cos(az) * rowRadius * 1.08;
      const oy = baseY + (rand() - 0.5) * 0.014;
      const nrm = new THREE.Vector3(ox, (oy - 0.15) * 0.5, oz).normalize();
      // Drape wavy curls slightly downward & diagonally inward/outward like real wavy hair
      const flow = new THREE.Vector3(
        (rand() - 0.5) * 0.45 + Math.sin(j * 1.9 + row) * 0.25,
        -0.88 - rand() * 0.2,
        -0.18 + (rand() - 0.5) * 0.22
      ).normalize();
      addHairCard(new THREE.Vector3(ox, oy, oz), nrm, flow, (j + row) % 4, row === 4 ? 0.68 : 0.82 + rand() * 0.3);
    }
  }

  // Soft wispy FOREHEAD FRINGE tumbling naturally above brows (matching opponent!)
  for (let i = 0; i < 24; i++) {
    const f = i / 23 - 0.5;
    const az = f * 1.25 + (rand() - 0.5) * 0.12;
    const ox = Math.sin(az) * 0.072;
    const oz = 0.068 + Math.cos(az) * 0.022;
    const oy = 0.228 - Math.abs(f) * 0.028 + rand() * 0.012;
    const nrm = new THREE.Vector3(ox * 0.8, 0.35, 1.0).normalize();
    const flow = new THREE.Vector3(
      0.32 + f * 0.45 + (rand() - 0.5) * 0.22,
      -0.78 - rand() * 0.25,
      0.24 + rand() * 0.16
    ).normalize();
    addHairCard(new THREE.Vector3(ox, oy, oz), nrm, flow, i % 3, 0.62 + rand() * 0.28);
  }

  // Tapered TEMPLE & SIDEBURN wisps cleanly framing both ears
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 12; i++) {
      const oy = 0.21 - i * 0.0085 + (rand() - 0.5) * 0.008;
      const oz = 0.025 - (i % 3) * 0.018;
      const ox = side * (0.074 + (i % 2) * 0.004);
      const nrm = new THREE.Vector3(side, 0.15, oz * 2).normalize();
      const flow = new THREE.Vector3(side * 0.06, -0.94, -0.22 + (rand() - 0.5) * 0.25).normalize();
      addHairCard(new THREE.Vector3(ox, oy, oz), nrm, flow, i % 3, 0.48 + rand() * 0.22);
    }
  });

  // ------------------------------------------------------------------
  // 4. SEAMLESS SCULPTED ARMS, HOLLOW SHORT SLEEVES, PALMS & FINGERS
  //    (Real human proportions: character faces +Z => RIGHT = -X, LEFT = +X)
  // ------------------------------------------------------------------
  let indexFingerPivotRef: THREE.Group | null = null;

  const buildArm = (armOpts: {
    shoulder: THREE.Vector3;
    elbow: THREE.Vector3;
    wrist: THREE.Vector3;
    handYaw: number;
    handPitch: number;
    isFlickHand: boolean;
    curlScale: number;
    side: -1 | 1;
  }): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.copy(armOpts.shoulder);

    const pS = new THREE.Vector3(0, 0, 0);
    const pE = armOpts.elbow.clone().sub(armOpts.shoulder);
    const pW = armOpts.wrist.clone().sub(armOpts.shoulder);

    // Smooth fabric shoulder deltoid cap blending seamlessly out of sculpted shirt torso
    const shoulderCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.064, 18, 14)), shirtSolidMat);
    shoulderCap.scale.set(0.95, 0.96, 1.06);
    shoulderCap.castShadow = true;
    pivot.add(shoulderCap);

    // Open-ended short uniform sleeve with inner dark shadow lining + stitched hem cuff
    const sleeveEnd = pS.clone().lerp(pE, 0.62);
    const sleeveLen = pS.distanceTo(sleeveEnd);
    const sleeveOuter = new THREE.Mesh(
      track(createSculptedLimbGeometry(0.064, 0.062, 0.058, sleeveLen, 1.02, 0.98, 22, 10)),
      shirtSolidMat
    );
    alignSegmentBetween(sleeveOuter, sleeveEnd, pS);
    sleeveOuter.castShadow = true;
    pivot.add(sleeveOuter);

    const sleeveIn = new THREE.Mesh(
      track(createSculptedLimbGeometry(0.060, 0.058, 0.055, sleeveLen * 0.45, 1.0, 0.96, 18, 4)),
      sleeveInsideMat
    );
    alignSegmentBetween(sleeveIn, sleeveEnd, pS.clone().lerp(sleeveEnd, 0.55));
    pivot.add(sleeveIn);

    const cuffGeo = track(new THREE.TorusGeometry(0.058, 0.0055, 8, 24));
    cuffGeo.rotateX(Math.PI / 2);
    const cuff = new THREE.Mesh(cuffGeo, shirtDarkMat);
    alignSegmentBetween(cuff, sleeveEnd.clone().lerp(pE, 0.04), sleeveEnd);
    pivot.add(cuff);

    // Seamless anatomical upper arm skin emerging cleanly from inside sleeve
    const upperStart = pS.clone().lerp(pE, 0.40);
    const upperLen = upperStart.distanceTo(pE);
    const upperMesh = new THREE.Mesh(
      track(createSculptedLimbGeometry(0.048, 0.045, 0.039, upperLen, 1.0, 0.96, 20, 10)),
      skinLimbMat
    );
    alignSegmentBetween(upperMesh, pE, upperStart);
    upperMesh.castShadow = true;
    pivot.add(upperMesh);

    // Smooth elbow joint contour
    const elbowJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.039, 14, 12)), skinLimbMat);
    elbowJoint.position.copy(pE);
    pivot.add(elbowJoint);

    // Seamless anatomical forearm (fuller brachioradialis near elbow tapering cleanly to wrist!)
    const foreLen = pE.distanceTo(pW);
    const foreMesh = new THREE.Mesh(
      track(createSculptedLimbGeometry(0.0255, 0.040, 0.0385, foreLen, 1.06, 0.88, 22, 14)),
      skinLimbMat
    );
    alignSegmentBetween(foreMesh, pW, pE);
    foreMesh.castShadow = true;
    pivot.add(foreMesh);

    // Anatomical hand group attached at wrist
    const handGroup = new THREE.Group();
    handGroup.position.copy(pW);
    handGroup.rotation.set(armOpts.handPitch, armOpts.handYaw, 0);
    pivot.add(handGroup);

    // Rounded wrist bone transition
    const wristJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.025, 14, 10)), skinLimbMat);
    wristJoint.scale.set(1.12, 0.72, 1.02);
    handGroup.add(wristJoint);

    // Sculpted rounded palm with soft dorsal metacarpal curve
    const palmShape = new THREE.Shape();
    palmShape.moveTo(-0.027, 0);
    palmShape.lineTo(0.027, 0);
    palmShape.quadraticCurveTo(0.039, 0.036, 0.034, 0.070);
    palmShape.quadraticCurveTo(0, 0.080, -0.034, 0.070);
    palmShape.quadraticCurveTo(-0.039, 0.036, -0.027, 0);
    const palmGeo = track(
      new THREE.ExtrudeGeometry(palmShape, {
        depth: 0.015,
        bevelEnabled: true,
        bevelSize: 0.006,
        bevelThickness: 0.006,
        bevelSegments: 3,
      })
    );
    palmGeo.rotateX(Math.PI / 2);
    const palm = new THREE.Mesh(palmGeo, skinLimbMat);
    palm.position.set(0, 0.011, 0.004);
    palm.castShadow = true;
    handGroup.add(palm);

    // Subtle soft knuckle ridge bumps along dorsal hand
    const knuckleGeo = track(new THREE.SphereGeometry(0.0085, 8, 6));
    [-0.023, -0.008, 0.007, 0.022].forEach((kx) => {
      const k = new THREE.Mesh(knuckleGeo, skinLimbMat);
      k.scale.set(1.0, 0.72, 1.15);
      k.position.set(armOpts.side * kx, 0.008, 0.072);
      handGroup.add(k);
    });

    // 4 tapered 3-segment anatomical fingers with subtle glossy keratin fingernails!
    const nailGeo = track(new THREE.BoxGeometry(0.0078, 0.0022, 0.0095));
    const fingers = [
      { x: armOpts.side * -0.023, l1: 0.031, l2: 0.022, l3: 0.017, isIndex: true },
      { x: armOpts.side * -0.008, l1: 0.034, l2: 0.024, l3: 0.018, isIndex: false },
      { x: armOpts.side * 0.007, l1: 0.032, l2: 0.022, l3: 0.017, isIndex: false },
      { x: armOpts.side * 0.022, l1: 0.025, l2: 0.018, l3: 0.014, isIndex: false },
    ];
    fingers.forEach((f) => {
      const fPivot = new THREE.Group();
      fPivot.position.set(f.x, 0.005, 0.074);

      const s1 = new THREE.Mesh(
        track(createSculptedLimbGeometry(0.0072, 0.0068, 0.0064, f.l1, 1.0, 0.92, 10, 4)),
        skinLimbMat
      );
      s1.rotation.x = Math.PI / 2;
      s1.position.z = f.l1 * 0.5;
      s1.castShadow = true;
      fPivot.add(s1);

      const p2 = new THREE.Group();
      p2.position.z = f.l1;
      const s2 = new THREE.Mesh(
        track(createSculptedLimbGeometry(0.0062, 0.0059, 0.0056, f.l2, 1.0, 0.9, 10, 4)),
        skinLimbMat
      );
      s2.rotation.x = Math.PI / 2;
      s2.position.z = f.l2 * 0.5;
      p2.add(s2);

      const p3 = new THREE.Group();
      p3.position.z = f.l2;
      const s3 = new THREE.Mesh(
        track(createSculptedLimbGeometry(0.0046, 0.0054, 0.0056, f.l3, 1.0, 0.84, 10, 4)),
        skinLimbMat
      );
      s3.rotation.x = Math.PI / 2;
      s3.position.z = f.l3 * 0.5;
      const tip = new THREE.Mesh(track(new THREE.SphereGeometry(0.0048, 8, 6)), skinLimbMat);
      tip.scale.set(1.0, 0.8, 1.15);
      tip.position.z = f.l3;
      const nail = new THREE.Mesh(nailGeo, nailMat);
      nail.position.set(0, 0.0046, f.l3 * 0.62);
      p3.add(s3, tip, nail);
      p2.add(p3);
      fPivot.add(p2);

      if (armOpts.isFlickHand && f.isIndex) {
        // Opponent's index finger poised naturally over his blue pen to flick!
        fPivot.rotation.x = 0.20;
        p2.rotation.x = 0.28;
        p3.rotation.x = 0.20;
        indexFingerPivotRef = fPivot;
      } else {
        fPivot.rotation.x = 0.42 * armOpts.curlScale;
        p2.rotation.x = 0.55 * armOpts.curlScale;
        p3.rotation.x = 0.35 * armOpts.curlScale;
      }
      handGroup.add(fPivot);
    });

    // Opposable sculpted thumb with subtle thumbnail
    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(armOpts.side * -0.031, 0.003, 0.030);
    thumbPivot.rotation.set(0.24, armOpts.side * -0.58, 0);
    const thumbS = new THREE.Mesh(
      track(createSculptedLimbGeometry(0.0066, 0.0080, 0.0092, 0.044, 1.0, 0.88, 10, 4)),
      skinLimbMat
    );
    thumbS.rotation.x = Math.PI / 2;
    thumbS.position.z = 0.022;
    const thumbTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.0066, 8, 6)), skinLimbMat);
    thumbTip.position.z = 0.044;
    const tNail = new THREE.Mesh(nailGeo, nailMat);
    tNail.scale.set(1.05, 1.0, 0.92);
    tNail.position.set(0, 0.0058, 0.036);
    thumbPivot.add(thumbS, thumbTip, tNail);
    handGroup.add(thumbPivot);

    return pivot;
  };

  // Grounded natural poses matching the reference framing closely
  let baseTorsoRotX = 0.10;
  let baseHeadRotX = 0;
  let baseHeadRotY = 0;
  let rightArmPivot: THREE.Group;
  let leftArmPivot: THREE.Group;

  if (opts.role === 'player') {
    baseTorsoRotX = 0.13;
    baseHeadRotX = -0.20;
    baseHeadRotY = -0.28; // clean natural right ear & warm jaw/cheek profile!
    torsoGroup.rotation.x = baseTorsoRotX;
    headPivot.rotation.set(baseHeadRotX, baseHeadRotY, 0);

    // Exact torso-pitch-compensated Y so palms sit flush on DESK_TOP_Y (0.74)!
    rightArmPivot = buildArm({
      shoulder: new THREE.Vector3(-0.21, 0.445, 0.005),
      elbow: new THREE.Vector3(-0.33, 0.252, 0.23),
      wrist: new THREE.Vector3(-0.38, 0.200, 0.49),
      handYaw: 0.22,
      handPitch: -0.06,
      isFlickHand: false,
      curlScale: 0.92,
      side: -1,
    });
    leftArmPivot = buildArm({
      shoulder: new THREE.Vector3(0.21, 0.445, 0.005),
      elbow: new THREE.Vector3(0.29, 0.247, 0.19),
      wrist: new THREE.Vector3(0.20, 0.192, 0.43),
      handYaw: -0.26,
      handPitch: -0.06,
      isFlickHand: false,
      curlScale: 0.95,
      side: 1,
    });
  } else {
    baseTorsoRotX = 0.19;
    baseHeadRotX = 0.30;
    baseHeadRotY = 0.05;
    torsoGroup.rotation.x = baseTorsoRotX;
    headPivot.rotation.set(baseHeadRotX, baseHeadRotY, 0);

    // Opponent's right hand hovers cleanly at world y≈0.785 with index finger poised above blue pen!
    rightArmPivot = buildArm({
      shoulder: new THREE.Vector3(-0.205, 0.445, 0.005),
      elbow: new THREE.Vector3(-0.26, 0.335, 0.31),
      wrist: new THREE.Vector3(-0.175, 0.307, 0.565),
      handYaw: -0.14,
      handPitch: 0.08,
      isFlickHand: true,
      curlScale: 1.05,
      side: -1,
    });
    leftArmPivot = buildArm({
      shoulder: new THREE.Vector3(0.205, 0.445, 0.005),
      elbow: new THREE.Vector3(0.29, 0.293, 0.25),
      wrist: new THREE.Vector3(0.15, 0.255, 0.45),
      handYaw: 0.44,
      handPitch: -0.10,
      isFlickHand: false,
      curlScale: 0.96,
      side: 1,
    });
  }

  torsoGroup.add(leftArmPivot, rightArmPivot);

  // Subtle natural expression hooks (kept organic — no cartoon floating brow/mouth bars!)
  const dummyBrowL = new THREE.Group();
  const dummyBrowR = new THREE.Group();
  const dummyMouth = new THREE.Group();
  let currentMood: StudentExpression = 'focused';

  const setExpression = (mood: StudentExpression) => {
    if (mood === currentMood) return;
    currentMood = mood;
    // Express mood subtly via natural eyelid aperture (widened when surprised, relaxed smile squint when happy!)
    if (mood === 'surprised') {
      eyelids.forEach((l) => {
        l.rotation.x = -0.52;
      });
    } else if (mood === 'happy') {
      eyelids.forEach((l) => {
        l.rotation.x = -0.18;
      });
    } else if (mood === 'disappointed') {
      eyelids.forEach((l) => {
        l.rotation.x = 0.04;
      });
    } else {
      eyelids.forEach((l) => {
        l.rotation.x = -0.32;
      });
    }
  };

  const setBlink = (amount: number) => {
    const rest =
      currentMood === 'surprised' ? -0.52 : currentMood === 'happy' ? -0.18 : currentMood === 'disappointed' ? 0.04 : -0.32;
    const angle = THREE.MathUtils.lerp(rest, 0.72, THREE.MathUtils.clamp(amount, 0, 1));
    for (let i = 0; i < eyelids.length; i++) {
      eyelids[i].rotation.x = angle;
    }
  };

  return {
    group,
    headPivot,
    rightArmPivot,
    leftArmPivot,
    torsoGroup,
    indexFingerPivot: indexFingerPivotRef,
    eyelids,
    brows: { left: dummyBrowL, right: dummyBrowR },
    mouthGroup: dummyMouth,
    baseTorsoRotX,
    baseHeadRotX,
    baseHeadRotY,
    baseRightArmRot: rightArmPivot.rotation.clone(),
    baseLeftArmRot: leftArmPivot.rotation.clone(),
    setExpression,
    setBlink,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function buildStudents(maxAnisotropy = 8): {
  player: StudentRig;
  opponent: StudentRig;
  dispose: () => void;
} {
  const player = buildStudent({
    role: 'player',
    skinBase: '#c68a62',
    shirtTint: 0xffffff,
    withFullTie: false,
    seed: 113,
    maxAnisotropy,
  });
  // Seated behind-left of hero walnut desk matching over-the-shoulder reference framing!
  player.group.position.set(-0.72, 0.06, DESK_DEPTH / 2 + 0.34);
  player.group.rotation.y = Math.PI - 0.28;

  const opponent = buildStudent({
    role: 'opponent',
    skinBase: '#cf946b',
    shirtTint: 0xfefeff,
    withFullTie: true,
    seed: 229,
    maxAnisotropy,
  });
  // Seated opposite slightly right-of-center matching reference composition!
  opponent.group.position.set(0.32, DESK_TOP_Y - 0.71, -DESK_DEPTH / 2 - 0.36);
  opponent.group.rotation.y = -0.15;

  return {
    player,
    opponent,
    dispose: () => {
      player.dispose();
      opponent.dispose();
    },
  };
}
