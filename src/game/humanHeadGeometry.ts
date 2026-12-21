import * as THREE from 'three';

/**
 * Exact anatomical UV coordinates shared between the sculpted 3D head mesh
 * and the 1024×1024 UV-aligned realistic face PBR texture generator.
 * u = 0.5 is dead-center front (+Z), v increases from neck base (0) to crown (1).
 */
export const HEAD_UV = {
  eyeRightU: 0.5 - 0.056,
  eyeLeftU: 0.5 + 0.056,
  eyeV: 0.565,
  browV: 0.625,
  noseTipV: 0.455,
  noseBaseV: 0.422,
  mouthV: 0.368,
  chinV: 0.285,
  jawV: 0.34,
  hairlineFrontV: 0.725,
  earRightU: 0.5 - 0.252,
  earLeftU: 0.5 + 0.252,
  earV: 0.515,
} as const;

/** Exact eye world offset inside headPivot local space (computed to match eye sockets!) */
export const EYE_SOCKET_POS = {
  right: new THREE.Vector3(-0.0305, 0.148, 0.0815),
  left: new THREE.Vector3(0.0305, 0.148, 0.0815),
  radius: 0.0128,
} as const;

function gauss(x: number, mu: number, sigma: number): number {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
}

function gauss2(x: number, y: number, mx: number, my: number, sx: number, sy: number): number {
  const dx = (x - mx) / sx;
  const dy = (y - my) / sy;
  return Math.exp(-0.5 * (dx * dx + dy * dy));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Wrap shortest angular distance for u in [0,1] */
function duWrap(u: number, center: number): number {
  let d = u - center;
  if (d > 0.5) d -= 1;
  if (d < -0.5) d += 1;
  return d;
}

/**
 * Generates a continuous high-resolution sculpted human teenage head + neck BufferGeometry
 * with realistic anatomical proportions (height ~0.23m including neck, width ~0.15m),
 * recessed eye sockets, continuous nose bridge/wings/nostrils, cheekbones, lips, jaw, and occiput.
 */
export function createSculptedHeadGeometry(
  radialSegs = 88,
  heightSegs = 64
): THREE.BufferGeometry {
  const cols = radialSegs + 1;
  const rows = heightSegs + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  for (let iy = 0; iy < rows; iy++) {
    const v = iy / heightSegs; // 0 = lower neck base, 1 = top of skull crown

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / radialSegs;
      // phi = 0 at u = 0.5 (+Z face center), ±PI at u = 0 / 1 (-Z back center)
      const phi = (u - 0.5) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const frontMask = smoothstep(-0.3, 0.55, cosP);
      const backMask = smoothstep(0.15, -0.75, cosP);
      const absDU = Math.abs(duWrap(u, 0.5));

      // Vertical coordinate mapping (y = 0 at neck base bottom, y ≈ 0.258 at crown)
      let y = 0.0;
      let rx = 0.056; // half-width X
      let rz = 0.058; // half-depth Z

      if (v < 0.26) {
        // Neck column flaring softly at collarbone base (v=0) and narrowing gently under jaw
        const nt = v / 0.26;
        y = nt * 0.072;
        rx = THREE.MathUtils.lerp(0.068, 0.050, smoothstep(0, 0.65, nt));
        rz = THREE.MathUtils.lerp(0.065, 0.052, smoothstep(0, 0.72, nt));
        // Subtle flare under occiput at back of neck
        if (cosP < 0) {
          rz += backMask * 0.012 * (1 - nt * 0.4);
        }
      } else {
        // Continuous head skull/face shell from submental jaw (v=0.26) to crown (v=1.0)
        const ht = (v - 0.26) / 0.74; // 0..1
        // Smooth dome closing at top crown
        const capTheta = ht * Math.PI; // 0 at bottom jaw base, PI at crown top
        const baseLat = Math.sin(capTheta);
        y = 0.068 + (1 - Math.cos(capTheta)) * 0.098; // spans ~0.068..0.264

        // Natural human head proportions: rounded fuller jaw/chin -> broad parietal skull -> dome crown
        const latJaw = Math.pow(Math.max(0.0001, baseLat), 0.50);
        const skullWide =
          0.072 * latJaw *
          (0.84 + 0.24 * smoothstep(0.18, 0.72, ht));
        const skullDeep =
          0.089 * latJaw *
          (0.88 + 0.14 * smoothstep(0.24, 0.70, ht));

        // Smooth blend from neck column into chin/jaw
        const blendJaw = smoothstep(0.26, 0.315, v);
        const chinForward = frontMask * smoothstep(0.0, 0.16, ht) * (1 - smoothstep(0.45, 0.72, ht));

        rx = THREE.MathUtils.lerp(0.050, skullWide, blendJaw);
        rz = THREE.MathUtils.lerp(0.052, skullDeep, blendJaw) + chinForward * 0.015;

        // Slightly flatter temples & fuller occipital back-of-head curve
        rz += backMask * 0.014 * gauss(ht, 0.58, 0.26);
        rx -= gauss2(Math.abs(phi), ht, 1.32, 0.64, 0.35, 0.18) * 0.004;
      }

      // Compute baseline position
      let x = sinP * rx;
      let z = cosP * rz;

      // Neck-to-jaw transition curve (pull front neck slightly back under chin for crisp jawline!)
      if (v >= 0.16 && v < 0.30) {
        const submental = frontMask * gauss(v, 0.238, 0.032);
        z -= submental * 0.014;
        // Subtle sternocleidomastoid ridges running diagonally down front-side neck
        const scm = gauss2(absDU, v, 0.115 - v * 0.16, 0.14, 0.025, 0.11);
        z += scm * 0.003 * frontMask;
        x += Math.sign(phi) * scm * 0.0022;
      }

      // --------------------------------------------------------------
      // ANATOMICAL FACIAL SCULPTING (Continuous Gaussian displacement)
      // --------------------------------------------------------------
      if (cosP > 0.05) {
        const faceMask = smoothstep(0.05, 0.45, cosP) * smoothstep(0.24, 0.28, v) * (1 - smoothstep(0.76, 0.88, v));
        // Taper chin & mandible silhouette smoothly
        const jawTaper = smoothstep(0.26, 0.42, v);
        x *= THREE.MathUtils.lerp(0.84, 1.0, jawTaper);

        // Defined chin projection (aligned naturally with lower lip & brow!)
        const chin = gauss2(absDU, v, 0, HEAD_UV.chinV + 0.032, 0.058, 0.036);
        z += chin * 0.021 * faceMask;
        y -= chin * 0.005 * faceMask;

        // Mandible / gonial jawline fullness
        const gonial = gauss2(absDU, v, 0.165, 0.365, 0.048, 0.055);
        x += Math.sign(phi) * gonial * 0.0048 * faceMask;
        z += gonial * 0.0045 * faceMask;

        // Subtle cheeks (zygomatic bones) & slight hollow below
        const cheek = gauss2(absDU, v, 0.118, 0.495, 0.055, 0.048);
        z += cheek * 0.0068 * faceMask;
        x += Math.sign(phi) * cheek * 0.0042 * faceMask;

        const cheekHollow = gauss2(absDU, v, 0.125, 0.41, 0.042, 0.04);
        z -= cheekHollow * 0.0022 * faceMask;

        // Superciliary brow ridge & glabella dip
        const browRidge = gauss2(absDU, v, 0.055, HEAD_UV.browV - 0.006, 0.058, 0.024);
        const glabella = gauss2(absDU, v, 0, 0.59, 0.022, 0.022);
        z += browRidge * 0.0075 * faceMask;
        z -= glabella * 0.0026 * faceMask;

        // Deep natural eye sockets (orbits) so glossy eyeballs nest cleanly INSIDE skull!
        const socketR = gauss2(u, v, HEAD_UV.eyeRightU, HEAD_UV.eyeV, 0.035, 0.029);
        const socketL = gauss2(u, v, HEAD_UV.eyeLeftU, HEAD_UV.eyeV, 0.035, 0.029);
        const socket = Math.max(socketR, socketL);
        z -= socket * 0.0155 * faceMask;

        // Subtle upper/lower eyelid rim wrapping sockets
        const lidRimR = gauss2(u, v, HEAD_UV.eyeRightU, HEAD_UV.eyeV + 0.020, 0.031, 0.009);
        const lidRimL = gauss2(u, v, HEAD_UV.eyeLeftU, HEAD_UV.eyeV + 0.020, 0.031, 0.009);
        z += Math.max(lidRimR, lidRimL) * 0.0052 * faceMask;

        // Continuous sculpted NOSE (balanced realistic teen projection — never pointy!)
        const bridgeMask = smoothstep(0.43, 0.47, v) * (1 - smoothstep(0.56, 0.61, v));
        const noseWidth = THREE.MathUtils.lerp(0.021, 0.013, smoothstep(0.44, 0.58, v));
        const bridge = Math.exp(-0.5 * Math.pow(absDU / noseWidth, 2)) * bridgeMask;
        const noseSlope = THREE.MathUtils.lerp(0.014, 0.004, smoothstep(0.45, 0.58, v));
        z += bridge * noseSlope * faceMask;

        // Rounded nose tip
        const noseTip = gauss2(absDU, v, 0, HEAD_UV.noseTipV, 0.020, 0.023);
        z += noseTip * 0.0095 * faceMask;
        y -= noseTip * 0.002 * faceMask;

        // Curved alar nostril wings blending softly into cheeks
        const alarR = gauss2(u, v, 0.5 - 0.027, 0.442, 0.014, 0.017);
        const alarL = gauss2(u, v, 0.5 + 0.027, 0.442, 0.014, 0.017);
        z += Math.max(alarR, alarL) * 0.006 * faceMask;
        x += (alarL - alarR) * 0.0028 * faceMask;

        // Underside nostril recesses
        const nostR = gauss2(u, v, 0.5 - 0.016, 0.427, 0.009, 0.008);
        const nostL = gauss2(u, v, 0.5 + 0.016, 0.427, 0.009, 0.008);
        z -= Math.max(nostR, nostL) * 0.004 * faceMask;
        y += Math.max(nostR, nostL) * 0.0018 * faceMask;

        // Philtrum indentation above upper lip
        const philtrum = gauss2(absDU, v, 0, 0.402, 0.011, 0.018);
        z -= philtrum * 0.0024 * faceMask;

        // Sculpted upper lip (with subtle cupid's bow), mouth crease & fuller lower lip!
        const lipSpan = 0.056;
        const cupid = 1 - gauss(absDU, 0, 0.008) * 0.28 + gauss(absDU, 0.015, 0.010) * 0.22;
        const upperLip =
          gauss2(absDU, v, 0, HEAD_UV.mouthV + 0.014, lipSpan * 0.72, 0.011) * cupid;
        const mouthCrease = gauss2(absDU, v, 0, HEAD_UV.mouthV, lipSpan * 0.78, 0.0045);
        const lowerLip = gauss2(absDU, v, 0, HEAD_UV.mouthV - 0.015, lipSpan * 0.64, 0.012);
        const mentolabial = gauss2(absDU, v, 0, HEAD_UV.mouthV - 0.036, 0.045, 0.015);
        const mouthCorner = gauss2(absDU, v, lipSpan * 0.78, HEAD_UV.mouthV + 0.001, 0.012, 0.012);

        z += upperLip * 0.0078 * faceMask;
        z += lowerLip * 0.0088 * faceMask;
        z -= mouthCrease * 0.0038 * faceMask;
        z -= mentolabial * 0.0042 * faceMask;
        z -= mouthCorner * 0.0028 * faceMask;

        // Forehead gentle curvature & slight vertical flattening
        const forehead = gauss2(absDU, v, 0, 0.70, 0.14, 0.08);
        z += forehead * 0.004 * faceMask;
      }

      // Close polar cap cleanly at top crown
      if (iy === rows - 1) {
        x = 0;
        z = -0.006;
      }

      const idx = iy * cols + ix;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * cols + ix;
      const b = iy * cols + ix + 1;
      const c = (iy + 1) * cols + ix;
      const d = (iy + 1) * cols + ix + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic curved tapered hair card ribbon strip for layered
 * alpha-cutout hair strands (zero macaroni tubes!).
 */
export function createHairCardGeometry(
  length: number,
  width: number,
  arch: number,
  waveAmp: number,
  waveFreq: number,
  segments = 6
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments; // 0 = root, 1 = wispy feathered tip
    // Taper gently toward tip & root for organic curl clusters
    const w = width * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.14);
    const z = t * length;
    // Arch outward then curl softly down toward tip
    const y = Math.sin(t * Math.PI) * arch - t * t * arch * 0.75;
    const xWave = Math.sin(t * Math.PI * waveFreq) * waveAmp;

    const li = i * 2;
    const ri = i * 2 + 1;

    positions[li * 3] = xWave - w * 0.5;
    positions[li * 3 + 1] = y - Math.abs(w) * 0.08;
    positions[li * 3 + 2] = z;

    positions[ri * 3] = xWave + w * 0.5;
    positions[ri * 3 + 1] = y - Math.abs(w) * 0.08;
    positions[ri * 3 + 2] = z;

    uvs[li * 2] = 0;
    uvs[li * 2 + 1] = 1 - t;
    uvs[ri * 2] = 1;
    uvs[ri * 2 + 1] = 1 - t;

    if (i < segments) {
      indices.push(li, ri, ri + 2);
      indices.push(li, ri + 2, li + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic sculpted continuous short-sleeve white uniform shirt torso
 * with sloped trapezius shoulders, fitted chest/waist, back shoulder blades,
 * and subtle realistic fabric folds & creases baked directly into vertex normals!
 */
export function createSculptedShirtTorsoGeometry(
  role: 'player' | 'opponent',
  radialSegs = 56,
  heightSegs = 36
): THREE.BufferGeometry {
  const cols = radialSegs + 1;
  const rows = heightSegs + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  for (let iy = 0; iy < rows; iy++) {
    const v = iy / heightSegs; // 0 = waist bottom, 1 = collar neck base

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / radialSegs;
      const phi = (u - 0.5) * Math.PI * 2; // 0 = front chest (+Z), ±PI = back (-Z)
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const y = v * 0.545; // 0..0.545m torso height

      // Realistic teen male torso widths: slender waist -> broad shoulders -> crisp neck base
      let rx = 0.148;
      let rz = 0.098;

      if (v < 0.78) {
        const t = v / 0.78;
        rx = THREE.MathUtils.lerp(0.142, 0.214, smoothstep(0.0, 0.92, t));
        rz = THREE.MathUtils.lerp(0.096, 0.118, smoothstep(0.0, 0.75, t));
      } else {
        // Sloped trapezius shoulders tapering cleanly to shirt collar neck opening
        const t = (v - 0.78) / 0.22;
        rx = THREE.MathUtils.lerp(0.214, 0.078, Math.pow(t, 0.85));
        rz = THREE.MathUtils.lerp(0.118, 0.074, Math.pow(t, 0.95));
      }

      // Square out chest & shoulder silhouette subtly (avoid round barrel shape!)
      const sq = 0.86 + 0.14 * Math.pow(Math.max(Math.abs(sinP), Math.abs(cosP)), 2.2);
      rx *= sq;

      let x = sinP * rx;
      let z = cosP * rz;

      // Subtle anatomical chest pectorals (front) & scapula shoulder blades (back)
      const frontMask = smoothstep(-0.1, 0.65, cosP);
      const backMask = smoothstep(0.1, -0.65, cosP);
      if (v > 0.45 && v < 0.86) {
        const pec = frontMask * gauss(v, 0.68, 0.12) * gauss(Math.abs(sinP), 0.45, 0.35);
        z += pec * 0.011;
        const scap = backMask * gauss(v, 0.72, 0.12) * gauss(Math.abs(sinP), 0.48, 0.32);
        z -= scap * 0.009;
      }

      // Subtle realistic cotton fabric drape & diagonal tension folds!
      const yokeBand = backMask * Math.exp(-Math.pow((v - 0.815) / 0.018, 2));
      const foldPhase = role === 'player' ? 0.6 : -0.4;
      const diagFold =
        Math.sin((sinP * 11.5 + v * 15.0 + foldPhase)) * 0.0032 * smoothstep(0.05, 0.45, v) * (1 - smoothstep(0.84, 0.98, v));
      const waistGather =
        Math.sin(phi * 7 + v * 6.0) * 0.0038 * (1 - smoothstep(0.0, 0.36, v));
      const shoulderPull =
        backMask * Math.sin((Math.abs(sinP) * 9 - v * 14)) * 0.0036 * gauss(v, 0.66, 0.18);

      const radialPush = diagFold + waistGather + shoulderPull - yokeBand * 0.0022;
      x += sinP * radialPush;
      z += cosP * radialPush;

      // Slight forward droop along neck collar rim on front vs higher back collar
      const collarDip = frontMask * smoothstep(0.88, 1.0, v) * 0.024;
      const outY = y - collarDip;

      const idx = iy * cols + ix;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = outY;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * cols + ix;
      const b = iy * cols + ix + 1;
      const c = (iy + 1) * cols + ix;
      const d = (iy + 1) * cols + ix + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic seamless sculpted arm segment along local +Y
 * with subtle anatomical muscle swells (bicep/tricep or brachioradialis/ulnar wrist taper).
 */
export function createSculptedLimbGeometry(
  rStart: number,
  rMid: number,
  rEnd: number,
  length: number,
  ellipseX = 1.0,
  ellipseZ = 0.96,
  radialSegs = 20,
  heightSegs = 14
): THREE.BufferGeometry {
  const cols = radialSegs + 1;
  const rows = heightSegs + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  for (let iy = 0; iy < rows; iy++) {
    const t = iy / heightSegs;
    const y = (t - 0.5) * length;
    // Smooth quadratic Bezier radius interpolation for natural limb fullness
    const inv = 1 - t;
    const r = inv * inv * rStart + 2 * inv * t * rMid + t * t * rEnd;

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / radialSegs;
      const a = u * Math.PI * 2;
      const x = Math.cos(a) * r * ellipseX;
      const z = Math.sin(a) * r * ellipseZ;

      const idx = iy * cols + ix;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = t;
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * cols + ix;
      const b = iy * cols + ix + 1;
      const c = (iy + 1) * cols + ix;
      const d = (iy + 1) * cols + ix + 1;
      indices.push(a, d, b);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
