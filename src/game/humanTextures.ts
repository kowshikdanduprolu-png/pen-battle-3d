import * as THREE from 'three';
import { HEAD_UV } from './humanHeadGeometry';

export interface HumanPBRSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  alphaMap?: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates high-resolution 1024×1024 UV-aligned realistic teenage face & skin PBR maps
 * matched pixel-for-pixel to HEAD_UV coordinates on createSculptedHeadGeometry().
 */
export function createFacePBRTextures(
  role: 'player' | 'opponent',
  maxAnisotropy = 8
): HumanPBRSet {
  const W = 1024;
  const H = 1024;
  const rand = seededRand(role === 'opponent' ? 401 : 707);

  // Helpers converting (u, v) in [0,1] to canvas pixel (x, y) (flipY=true => y = (1-v)*H)
  const px = (u: number) => u * W;
  const py = (v: number) => (1 - v) * H;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = W;
  colCanvas.height = H;
  const c = colCanvas.getContext('2d')!;

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = W;
  bmpCanvas.height = H;
  const b = bmpCanvas.getContext('2d')!;

  const rghCanvas = document.createElement('canvas');
  rghCanvas.width = W;
  rghCanvas.height = H;
  const r = rghCanvas.getContext('2d')!;

  // Base warm natural Indian teen skin tone
  const baseSkin = role === 'opponent' ? '#cf946b' : '#c68a62';
  c.fillStyle = baseSkin;
  c.fillRect(0, 0, W, H);

  b.fillStyle = '#808080';
  b.fillRect(0, 0, W, H);

  // Base matte-satin skin roughness (~0.56)
  r.fillStyle = 'rgb(144,144,144)';
  r.fillRect(0, 0, W, H);

  // Organic multi-scale subsurface skin mottling (removes flat CGI plastic look!)
  for (let i = 0; i < 160; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const rad = 24 + rand() * 88;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    const pick = rand();
    if (pick < 0.38) {
      g.addColorStop(0, 'rgba(182, 96, 62, 0.065)');
    } else if (pick < 0.72) {
      g.addColorStop(0, 'rgba(244, 206, 174, 0.075)');
    } else {
      g.addColorStop(0, 'rgba(148, 86, 56, 0.055)');
    }
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Soft neck & under-jaw ambient occlusion (natural warm sienna shadow)
  const jawAO = c.createLinearGradient(0, py(0.32), 0, py(0.18));
  jawAO.addColorStop(0, 'rgba(92, 46, 26, 0)');
  jawAO.addColorStop(0.52, 'rgba(92, 46, 26, 0.24)');
  jawAO.addColorStop(1, 'rgba(84, 42, 22, 0.14)');
  c.fillStyle = jawAO;
  c.fillRect(0, py(0.32), W, py(0.18) - py(0.32));

  // Subtle warm subsurface blush on cheeks, nose tip, chin, and forehead center
  const addSoftBlob = (
    ctx: CanvasRenderingContext2D,
    u: number,
    v: number,
    rx: number,
    ry: number,
    color: string
  ) => {
    ctx.save();
    ctx.translate(px(u), py(v));
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * W);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx * W, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Warm healthy skin blush across cheeks & nose bridge
  addSoftBlob(c, 0.5 - 0.10, 0.49, 0.058, 0.044, 'rgba(196, 86, 62, 0.22)');
  addSoftBlob(c, 0.5 + 0.10, 0.49, 0.058, 0.044, 'rgba(196, 86, 62, 0.22)');
  addSoftBlob(c, 0.5, HEAD_UV.noseTipV + 0.008, 0.028, 0.024, 'rgba(202, 94, 68, 0.24)');
  addSoftBlob(c, 0.5, 0.695, 0.075, 0.045, 'rgba(248, 212, 182, 0.18)'); // sunlit forehead sheen
  addSoftBlob(c, 0.5, HEAD_UV.chinV + 0.015, 0.036, 0.026, 'rgba(198, 98, 72, 0.15)');

  // Subtle side-nose & under-eye orbital depth shading
  addSoftBlob(c, 0.5 - 0.026, 0.505, 0.018, 0.048, 'rgba(116, 62, 38, 0.24)');
  addSoftBlob(c, 0.5 + 0.026, 0.505, 0.018, 0.048, 'rgba(116, 62, 38, 0.24)');
  addSoftBlob(c, 0.5, 0.52, 0.008, 0.055, 'rgba(255, 224, 198, 0.26)'); // nose bridge highlight

  // Subtle recessed nostril shadows
  addSoftBlob(c, 0.5 - 0.016, HEAD_UV.noseBaseV + 0.005, 0.0095, 0.007, 'rgba(54, 24, 14, 0.68)');
  addSoftBlob(c, 0.5 + 0.016, HEAD_UV.noseBaseV + 0.005, 0.0095, 0.007, 'rgba(54, 24, 14, 0.68)');
  // Soft philtrum shadow
  addSoftBlob(c, 0.5, 0.402, 0.008, 0.016, 'rgba(112, 58, 36, 0.22)');

  // Dewy lower-roughness highlights on nose tip, brow center & cheeks (lifelike skin!)
  addSoftBlob(r, 0.5, HEAD_UV.noseTipV + 0.006, 0.022, 0.018, 'rgba(92,92,92,0.85)');
  addSoftBlob(r, 0.5, 0.52, 0.011, 0.045, 'rgba(96,96,96,0.75)');
  addSoftBlob(r, 0.5, 0.695, 0.075, 0.04, 'rgba(104,104,104,0.65)');
  addSoftBlob(r, 0.5 - 0.095, 0.50, 0.045, 0.032, 'rgba(106,106,106,0.65)');
  addSoftBlob(r, 0.5 + 0.095, 0.50, 0.045, 0.032, 'rgba(106,106,106,0.65)');

  // ------------------------------------------------------------------
  // REALISTIC EYE SOCKETS, UPPER LID CREASE & FINE EYELASH ROOT SHADING
  // ------------------------------------------------------------------
  [HEAD_UV.eyeRightU, HEAD_UV.eyeLeftU].forEach((eu, idx) => {
    const side = idx === 0 ? -1 : 1;
    // Soft deep socket ambient shadow
    addSoftBlob(c, eu, HEAD_UV.eyeV + 0.004, 0.044, 0.030, 'rgba(88, 46, 28, 0.34)');
    // Gentle under-eye warm depth
    addSoftBlob(c, eu, HEAD_UV.eyeV - 0.024, 0.032, 0.014, 'rgba(112, 58, 42, 0.20)');
    // Upper eyelid crease line
    c.strokeStyle = 'rgba(72, 34, 18, 0.42)';
    c.lineWidth = 2.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(px(eu - 0.029 * side), py(HEAD_UV.eyeV + 0.017));
    c.quadraticCurveTo(
      px(eu),
      py(HEAD_UV.eyeV + 0.029),
      px(eu + 0.031 * side),
      py(HEAD_UV.eyeV + 0.012)
    );
    c.stroke();

    // Subtle dark upper eyelash line right above eye opening
    c.strokeStyle = 'rgba(20, 14, 11, 0.72)';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(px(eu - 0.024 * side), py(HEAD_UV.eyeV + 0.006));
    c.quadraticCurveTo(
      px(eu),
      py(HEAD_UV.eyeV + 0.014),
      px(eu + 0.026 * side),
      py(HEAD_UV.eyeV + 0.003)
    );
    c.stroke();
  });

  // ------------------------------------------------------------------
  // REALISTIC FEATHERED EYEBROWS (180 individual dark hair strokes per brow!)
  // ------------------------------------------------------------------
  [HEAD_UV.eyeRightU, HEAD_UV.eyeLeftU].forEach((eu, idx) => {
    const side = idx === 0 ? -1 : 1; // -1 = right brow (inner at +0.028), +1 = left brow
    // Soft brow shadow base under individual hairs
    addSoftBlob(c, eu + side * 0.004, HEAD_UV.browV, 0.038, 0.012, 'rgba(32, 22, 17, 0.44)');

    for (let i = 0; i < 185; i++) {
      const t = i / 184; // 0 = inner nose end, 1 = outer temple tail
      const bu = eu - side * 0.027 + side * t * 0.062;
      const arch = Math.sin(Math.pow(t, 0.78) * Math.PI) * 0.012 - t * 0.006;
      const thickness = (1 - t * 0.58) * 0.015;
      const bv = HEAD_UV.browV - 0.005 + arch + (rand() - 0.5) * thickness;

      const ang = side * (-0.52 + t * 0.28 + (rand() - 0.5) * 0.22);
      const len = (8 + rand() * 10) * (1 - t * 0.35);

      c.strokeStyle =
        rand() > 0.25 ? 'rgba(20, 15, 13, 0.85)' : 'rgba(42, 30, 24, 0.65)';
      c.lineWidth = 1.0 + rand() * 1.1;
      c.beginPath();
      c.moveTo(px(bu), py(bv));
      c.lineTo(px(bu) + Math.cos(ang) * len * side, py(bv) + Math.sin(ang) * len * 0.6);
      c.stroke();

      // Subtle brow hair ridge in bump map
      b.strokeStyle = 'rgba(165,165,165,0.45)';
      b.lineWidth = 1.1;
      b.beginPath();
      b.moveTo(px(bu), py(bv));
      b.lineTo(px(bu) + Math.cos(ang) * len * side, py(bv) + Math.sin(ang) * len * 0.6);
      b.stroke();
    }
  });

  // ------------------------------------------------------------------
  // REALISTIC SCULPTED LIPS (soft rose-brown gradient, crease, glossy lower lip!)
  // ------------------------------------------------------------------
  const lipW = 0.044;
  const mouthY = py(HEAD_UV.mouthV);
  const mouthX = px(0.5);

  // Upper lip cupid's bow path
  c.save();
  c.beginPath();
  c.moveTo(mouthX - lipW * W, mouthY + 2);
  c.quadraticCurveTo(mouthX - lipW * W * 0.45, mouthY - 12, mouthX - lipW * W * 0.16, mouthY - 10);
  c.quadraticCurveTo(mouthX, mouthY - 6, mouthX + lipW * W * 0.16, mouthY - 10);
  c.quadraticCurveTo(mouthX + lipW * W * 0.45, mouthY - 12, mouthX + lipW * W, mouthY + 2);
  c.quadraticCurveTo(mouthX, mouthY + 4, mouthX - lipW * W, mouthY + 2);
  c.closePath();
  const upGrad = c.createLinearGradient(0, mouthY - 14, 0, mouthY + 4);
  upGrad.addColorStop(0, 'rgba(148, 76, 68, 0.25)');
  upGrad.addColorStop(0.55, 'rgba(138, 66, 58, 0.86)');
  upGrad.addColorStop(1, 'rgba(92, 36, 30, 0.92)');
  c.fillStyle = upGrad;
  c.fill();

  // Lower fuller lip
  c.beginPath();
  c.moveTo(mouthX - lipW * W * 0.96, mouthY + 2);
  c.quadraticCurveTo(mouthX, mouthY + 5, mouthX + lipW * W * 0.96, mouthY + 2);
  c.quadraticCurveTo(mouthX + lipW * W * 0.42, mouthY + 20, mouthX, mouthY + 21);
  c.quadraticCurveTo(mouthX - lipW * W * 0.42, mouthY + 20, mouthX - lipW * W * 0.96, mouthY + 2);
  c.closePath();
  const loGrad = c.createLinearGradient(0, mouthY + 2, 0, mouthY + 22);
  loGrad.addColorStop(0, 'rgba(96, 40, 34, 0.92)');
  loGrad.addColorStop(0.45, 'rgba(166, 86, 76, 0.88)');
  loGrad.addColorStop(0.88, 'rgba(176, 98, 86, 0.55)');
  loGrad.addColorStop(1, 'rgba(176, 98, 86, 0)');
  c.fillStyle = loGrad;
  c.fill();

  // Soft natural lip-parting shadow line & subtle vertical lip texture
  c.strokeStyle = 'rgba(54, 18, 15, 0.72)';
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(mouthX - lipW * W * 0.92, mouthY + 2);
  c.quadraticCurveTo(mouthX, mouthY + 4.5, mouthX + lipW * W * 0.92, mouthY + 2);
  c.stroke();

  c.strokeStyle = 'rgba(255, 212, 200, 0.14)';
  c.lineWidth = 1.2;
  for (let i = -14; i <= 14; i++) {
    const lx = mouthX + i * 2.5;
    c.beginPath();
    c.moveTo(lx, mouthY + 5);
    c.lineTo(lx + (rand() - 0.5) * 1.5, mouthY + 15);
    c.stroke();
  }
  c.restore();

  // Slightly glossier roughness on lower lip
  addSoftBlob(r, 0.5, HEAD_UV.mouthV - 0.011, 0.032, 0.012, 'rgba(84,84,84,0.85)');

  // ------------------------------------------------------------------
  // SOFT FEATHERED HAIRLINE & NAPE SCALP BASE (blends seamlessly into hair cards!)
  // ------------------------------------------------------------------
  const drawScalpBase = () => {
    c.save();
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(W, 0);
    // Walk across U from right back (-Z) -> right ear -> forehead -> left ear -> left back (-Z)
    for (let i = 64; i >= 0; i--) {
      const u = i / 64;
      const distFront = Math.abs(u - 0.5);
      // Higher at forehead (v~0.74), dips low at sideburns (distFront~0.19), drops down nape at back (distFront>0.32)!
      let hv = 0.735;
      if (distFront < 0.16) {
        hv = 0.742 - Math.pow(distFront / 0.16, 2) * 0.065;
      } else if (distFront < 0.27) {
        // Temple/sideburn dip cleanly ahead of ear
        hv = 0.677 - Math.sin(((distFront - 0.16) / 0.11) * Math.PI) * 0.14;
      } else {
        // Sweep around behind ears and down the nape (natural tapered neckline!)
        const bt = Math.min(1, (distFront - 0.27) / 0.23);
        hv = THREE.MathUtils.lerp(0.62, 0.285, bt * bt * (3 - 2 * bt));
      }
      c.lineTo(px(u), py(hv));
    }
    c.closePath();
    c.fillStyle = '#140f0d';
    c.fill();
    c.restore();

    // Soft feathered wispy root hairs along hairline border so zero hard painted edge!
    for (let i = 0; i < 620; i++) {
      const u = rand();
      const distFront = Math.abs(u - 0.5);
      let hv = 0.735;
      if (distFront < 0.16) {
        hv = 0.742 - Math.pow(distFront / 0.16, 2) * 0.065;
      } else if (distFront < 0.27) {
        hv = 0.677 - Math.sin(((distFront - 0.16) / 0.11) * Math.PI) * 0.14;
      } else {
        const bt = Math.min(1, (distFront - 0.27) / 0.23);
        hv = THREE.MathUtils.lerp(0.62, 0.285, bt * bt * (3 - 2 * bt));
      }
      const x = px(u);
      const y = py(hv + (rand() - 0.5) * 0.025);
      c.strokeStyle = rand() > 0.4 ? 'rgba(18, 13, 11, 0.72)' : 'rgba(42, 30, 24, 0.52)';
      c.lineWidth = 1 + rand() * 1.4;
      c.beginPath();
      c.moveTo(x, y - 10);
      c.lineTo(x + (rand() - 0.5) * 8, y + 12 + rand() * 14);
      c.stroke();
    }
  };
  drawScalpBase();

  // Micro skin pores across entire face & neck
  for (let i = 0; i < 12000; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const bv = Math.floor(114 + rand() * 26);
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(x, y, 1.5, 1.5);
    c.fillStyle = rand() > 0.5 ? 'rgba(95,48,28,0.032)' : 'rgba(255,230,208,0.028)';
    c.fillRect(x, y, 1.4, 1.4);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, maxAnisotropy);

  const bumpMap = new THREE.CanvasTexture(bmpCanvas);
  bumpMap.anisotropy = Math.min(4, maxAnisotropy);

  const roughnessMap = new THREE.CanvasTexture(rghCanvas);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates high-resolution 512×512 alpha-cutout wavy dark hair card textures
 * (individual crisp feathered strands + warm sunlight sheen + bump map).
 */
export function createHairCardTextures(maxAnisotropy = 8): HumanPBRSet {
  const W = 512;
  const H = 512;
  const rand = seededRand(909);

  const colCanvas = document.createElement('canvas');
  colCanvas.width = W;
  colCanvas.height = H;
  const c = colCanvas.getContext('2d')!;
  c.clearRect(0, 0, W, H);

  const alpCanvas = document.createElement('canvas');
  alpCanvas.width = W;
  alpCanvas.height = H;
  const a = alpCanvas.getContext('2d')!;
  a.fillStyle = '#000000';
  a.fillRect(0, 0, W, H);

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = W;
  bmpCanvas.height = H;
  const b = bmpCanvas.getContext('2d')!;
  b.fillStyle = '#404040';
  b.fillRect(0, 0, W, H);

  // Paint ~160 individual tapered wavy hair strands feathered at edges & tips!
  for (let i = 0; i < 160; i++) {
    const centerBias = (rand() - 0.5) * (rand() > 0.25 ? 0.82 : 0.96);
    const startX = W * (0.5 + centerBias * 0.44);
    const endY = H * (0.68 + rand() * 0.30);
    const freq = 0.012 + rand() * 0.012;
    const amp = 6 + rand() * 14;
    const phase = rand() * Math.PI * 2;
    const lw = 2.2 + rand() * 3.8;
    const sheen = rand();

    // Rich dark espresso/obsidian hair with sunlit warm-brown top sheen strands
    const grad = c.createLinearGradient(0, 0, 0, endY);
    if (sheen > 0.82) {
      grad.addColorStop(0, '#140f0d');
      grad.addColorStop(0.38, '#3f2f26');
      grad.addColorStop(0.68, '#533e32');
      grad.addColorStop(1, '#1d1512');
    } else if (sheen > 0.45) {
      grad.addColorStop(0, '#110d0b');
      grad.addColorStop(0.45, '#2b201a');
      grad.addColorStop(1, '#140f0d');
    } else {
      grad.addColorStop(0, '#0c0908');
      grad.addColorStop(0.5, '#1a1412');
      grad.addColorStop(1, '#0e0b0a');
    }

    const aGrad = a.createLinearGradient(0, 0, 0, endY);
    aGrad.addColorStop(0, '#444444');
    aGrad.addColorStop(0.14, '#ffffff');
    aGrad.addColorStop(0.76, '#f0f0f0');
    aGrad.addColorStop(1, '#000000');

    const bv = Math.floor(110 + sheen * 135);
    c.strokeStyle = grad;
    a.strokeStyle = aGrad;
    b.strokeStyle = `rgb(${bv},${bv},${bv})`;
    c.lineWidth = lw;
    a.lineWidth = lw * 1.15;
    b.lineWidth = lw;
    c.lineCap = 'round';
    a.lineCap = 'round';

    c.beginPath();
    a.beginPath();
    b.beginPath();
    for (let y = 0; y <= endY; y += 16) {
      const t = y / endY;
      const spread = 1 - Math.sin(t * Math.PI * 0.5) * 0.14;
      const x = W * 0.5 + (startX - W * 0.5) * spread + Math.sin(y * freq + phase) * amp * (0.3 + t * 0.7);
      if (y === 0) {
        c.moveTo(x, y);
        a.moveTo(x, y);
        b.moveTo(x, y);
      } else {
        c.lineTo(x, y);
        a.lineTo(x, y);
        b.lineTo(x, y);
      }
    }
    c.stroke();
    a.stroke();
    b.stroke();
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, maxAnisotropy);

  const alphaMap = new THREE.CanvasTexture(alpCanvas);
  const bumpMap = new THREE.CanvasTexture(bmpCanvas);

  return {
    map,
    bumpMap,
    alphaMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      alphaMap.dispose();
    },
  };
}

/**
 * Generates crisp 1024×1024 UV-aligned Indian school white cotton uniform shirt textures
 * (back yoke seam, stitched button placket, pocket, subtle cotton weave & soft fold AO).
 */
export function createUniformShirtPBRTextures(
  role: 'player' | 'opponent',
  maxAnisotropy = 8
): HumanPBRSet {
  const W = 1024;
  const H = 1024;
  const cCan = document.createElement('canvas');
  cCan.width = W;
  cCan.height = H;
  const c = cCan.getContext('2d')!;

  const bCan = document.createElement('canvas');
  bCan.width = W;
  bCan.height = H;
  const b = bCan.getContext('2d')!;

  // Natural crisp daylight-white cotton twill (cool bluish shadow warmth like real shirt)
  c.fillStyle = '#eef1f8';
  c.fillRect(0, 0, W, H);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, W, H);

  // Subtle woven Oxford cotton crosshatch
  c.fillStyle = 'rgba(176, 188, 212, 0.10)';
  b.fillStyle = 'rgba(155, 155, 155, 0.16)';
  for (let y = 0; y < H; y += 4) {
    c.fillRect(0, y, W, 1);
    b.fillRect(0, y, W, 1);
  }
  for (let x = 0; x < W; x += 4) {
    c.fillRect(x, 0, 1, H);
  }

  // Soft diagonal cotton fold shadows matching sculpted 3D creases
  const phase = role === 'player' ? 0.6 : -0.4;
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * W;
    const g = c.createLinearGradient(x, 0, x + 78, H);
    g.addColorStop(0, 'rgba(176, 188, 216, 0)');
    g.addColorStop(0.5, `rgba(170, 184, 214, ${0.09 + 0.05 * Math.sin(i + phase)})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = g;
    c.fillRect(x, 0, 78, H);
  }

  // Soft ambient occlusion near underarms (u ≈ 0.25 & u ≈ 0.75) and lower waist
  const waistAO = c.createLinearGradient(0, H * 0.72, 0, H);
  waistAO.addColorStop(0, 'rgba(165,178,205,0)');
  waistAO.addColorStop(1, 'rgba(155,168,198,0.22)');
  c.fillStyle = waistAO;
  c.fillRect(0, H * 0.72, W, H * 0.28);

  const collarAO = c.createLinearGradient(0, 0, 0, H * 0.12);
  collarAO.addColorStop(0, 'rgba(140,152,182,0.34)');
  collarAO.addColorStop(1, 'rgba(140,152,182,0)');
  c.fillStyle = collarAO;
  c.fillRect(0, 0, W, H * 0.12);

  // Crisp stitched BACK YOKE seam (u near 0 & 1 wraps behind back, v ≈ 0.815 => y ≈ 0.185*H)
  const yokeY = H * (1 - 0.815);
  c.strokeStyle = 'rgba(142, 156, 186, 0.58)';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, yokeY);
  c.lineTo(W * 0.26, yokeY);
  c.moveTo(W * 0.74, yokeY);
  c.lineTo(W, yokeY);
  c.stroke();
  c.setLineDash([7, 5]);
  c.strokeStyle = 'rgba(168, 178, 204, 0.65)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(0, yokeY + 5);
  c.lineTo(W * 0.26, yokeY + 5);
  c.moveTo(W * 0.74, yokeY + 5);
  c.lineTo(W, yokeY + 5);
  c.stroke();
  c.setLineDash([]);
  // Subtle box-pleat center back shadow (authentic Indian school shirt!)
  const pleatG = c.createLinearGradient(0, yokeY, 0, H * 0.55);
  pleatG.addColorStop(0, 'rgba(138, 152, 184, 0.26)');
  pleatG.addColorStop(1, 'rgba(138, 152, 184, 0)');
  c.fillStyle = pleatG;
  c.fillRect(0, yokeY, 14, H * 0.36);
  c.fillRect(W - 14, yokeY, 14, H * 0.36);

  // Front button placket (centered at u = 0.5)
  const pxCenter = W * 0.5;
  c.fillStyle = '#e7ebf5';
  c.fillRect(pxCenter - 15, H * 0.04, 30, H * 0.96);
  c.strokeStyle = 'rgba(142, 156, 186, 0.5)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(pxCenter - 15, H * 0.04);
  c.lineTo(pxCenter - 15, H);
  c.moveTo(pxCenter + 15, H * 0.04);
  c.lineTo(pxCenter + 15, H);
  c.stroke();

  // Tiny pearlescent buttons down front placket
  [0.18, 0.31, 0.44, 0.57, 0.70, 0.83].forEach((fy) => {
    const by = H * fy;
    c.fillStyle = 'rgba(110,124,154,0.32)';
    c.beginPath();
    c.arc(pxCenter + 1, by + 2, 6.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fbfcfe';
    c.beginPath();
    c.arc(pxCenter, by, 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(130,144,170,0.55)';
    c.beginPath();
    c.arc(pxCenter - 2, by, 1, 0, Math.PI * 2);
    c.arc(pxCenter + 2, by, 1, 0, Math.PI * 2);
    c.fill();
  });

  // Left chest shirt pocket (viewer's right on opponent => u ≈ 0.585)
  const pkX = W * 0.558;
  const pkY = H * 0.30;
  const pkW = 86;
  const pkH = 98;
  c.fillStyle = 'rgba(155, 168, 198, 0.14)';
  c.fillRect(pkX + 3, pkY + 4, pkW, pkH);
  c.fillStyle = '#f2f4fa';
  c.fillRect(pkX, pkY, pkW, pkH);
  c.strokeStyle = 'rgba(148, 160, 188, 0.65)';
  c.lineWidth = 2;
  c.strokeRect(pkX, pkY, pkW, pkH);
  c.beginPath();
  c.moveTo(pkX, pkY + 14);
  c.lineTo(pkX + pkW, pkY + 14);
  c.stroke();

  const map = new THREE.CanvasTexture(cCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, maxAnisotropy);

  const bumpMap = new THREE.CanvasTexture(bCan);
  bumpMap.anisotropy = Math.min(4, maxAnisotropy);

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates crisp 512×512 natural realistic human eye texture with warm sclera,
 * dark limbal ring, layered espresso-brown iris fibers, deep pupil, and sunlit catchlight.
 */
export function createRealisticEyeTexture(maxAnisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft warm off-white sclera shaded naturally near orbit rim
  const sc = ctx.createRadialGradient(size / 2, size / 2, 70, size / 2, size / 2, size * 0.56);
  sc.addColorStop(0, '#f5f2ed');
  sc.addColorStop(0.72, '#e8dfd6');
  sc.addColorStop(1, '#baa397');
  ctx.fillStyle = sc;
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const irisR = size * 0.255;

  // Limbal ring
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fillStyle = '#120b08';
  ctx.fill();

  // Warm layered espresso-brown iris
  const irGrad = ctx.createRadialGradient(cx, cy, irisR * 0.24, cx, cy, irisR * 0.96);
  irGrad.addColorStop(0, '#5a361e');
  irGrad.addColorStop(0.45, '#3b2113');
  irGrad.addColorStop(0.84, '#1f120b');
  irGrad.addColorStop(1, '#0e0805');
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.93, 0, Math.PI * 2);
  ctx.fillStyle = irGrad;
  ctx.fill();

  // Delicate radial iris fibers
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(155, 98, 56, 0.28)' : 'rgba(16, 9, 6, 0.36)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * irisR * 0.34, cy + Math.sin(a) * irisR * 0.34);
    ctx.lineTo(cx + Math.cos(a) * irisR * 0.89, cy + Math.sin(a) * irisR * 0.89);
    ctx.stroke();
  }

  // Deep pupil
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#050404';
  ctx.fill();

  // Natural classroom window reflection catchlights
  ctx.fillStyle = 'rgba(255, 250, 240, 0.9)';
  ctx.beginPath();
  ctx.ellipse(cx - irisR * 0.34, cy - irisR * 0.36, 15, 11, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(cx + irisR * 0.28, cy + irisR * 0.26, 6, 0, Math.PI * 2);
  ctx.fill();

  // Upper eyelid soft AO shadow across top of cornea
  const lidAO = ctx.createLinearGradient(0, 0, 0, size * 0.46);
  lidAO.addColorStop(0, 'rgba(26, 14, 10, 0.42)');
  lidAO.addColorStop(1, 'rgba(26, 14, 10, 0)');
  ctx.fillStyle = lidAO;
  ctx.fillRect(0, 0, size, size * 0.46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Generates seamless 512×512 limb/hand skin PBR maps with subtle warm pore grain
 * and knuckle/sun-tan tonal variation.
 */
export function createLimbSkinTextures(
  baseHex: string,
  maxAnisotropy = 4,
  seed = 303
): HumanPBRSet {
  const size = 256;
  const rand = seededRand(seed);
  const cCan = document.createElement('canvas');
  cCan.width = size;
  cCan.height = size;
  const c = cCan.getContext('2d')!;
  c.fillStyle = baseHex;
  c.fillRect(0, 0, size, size);

  const bCan = document.createElement('canvas');
  bCan.width = size;
  bCan.height = size;
  const b = bCan.getContext('2d')!;
  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 42;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(182, 92, 58, 0.08)' : 'rgba(248, 214, 184, 0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const bv = Math.floor(114 + rand() * 28);
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(x, y, 1.5, 1.5);
  }

  const map = new THREE.CanvasTexture(cCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = Math.min(4, maxAnisotropy);

  const bumpMap = new THREE.CanvasTexture(bCan);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}
