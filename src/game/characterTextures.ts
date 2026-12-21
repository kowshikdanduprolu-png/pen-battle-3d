import * as THREE from 'three';

export interface CharacterPBRTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Procedural warm human skin PBR maps (micro-pores, gentle undertone variation,
 * subtle specular oiliness variation) with zero external asset dependencies.
 */
export function createSkinTextures(
  baseHex: string,
  warmHex: string,
  maxAnisotropy = 4,
  seed = 101
): CharacterPBRTextures {
  const size = 256;
  const rand = seededRandom(seed);

  // Albedo
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;
  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);

  // Subtle organic tonal blotches (warm subsurface glow)
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 44;
    const g = cCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.45 ? warmHex : 'rgba(255, 226, 200, 0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Soft pores & subtle skin freckle variation
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const alpha = 0.015 + rand() * 0.025;
    cCtx.fillStyle = rand() > 0.5 ? `rgba(110,60,36,${alpha})` : `rgba(255,235,215,${alpha})`;
    cCtx.fillRect(x, y, 1.5, 1.5);
  }

  // Bump map (linear)
  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = size;
  bmpCanvas.height = size;
  const bCtx = bmpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(110 + rand() * 34);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 1.5, 1.5);
  }

  // Roughness map (linear: 0.48-0.64 subtle sheen)
  const rghCanvas = document.createElement('canvas');
  rghCanvas.width = size;
  rghCanvas.height = size;
  const rCtx = rghCanvas.getContext('2d')!;
  rCtx.fillStyle = 'rgb(142,142,142)'; // ~0.55 base roughness
  rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 40; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 20 + rand() * 48;
    const g = rCtx.createRadialGradient(x, y, 0, x, y, r);
    const v = Math.floor(124 + rand() * 38);
    g.addColorStop(0, `rgba(${v},${v},${v},0.4)`);
    g.addColorStop(1, 'rgba(142,142,142,0)');
    rCtx.fillStyle = g;
    rCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = Math.min(8, maxAnisotropy);

  const bumpMap = new THREE.CanvasTexture(bmpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rghCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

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
 * Procedural dark wavy hair strand texture with directional sheen highlights
 * so hair catches sunlight naturally from behind and above.
 */
export function createHairTextures(maxAnisotropy = 4, seed = 202): CharacterPBRTextures {
  const size = 256;
  const rand = seededRandom(seed);

  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;
  cCtx.fillStyle = '#120e0c';
  cCtx.fillRect(0, 0, size, size);

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = size;
  bmpCanvas.height = size;
  const bCtx = bmpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#5a5a5a';
  bCtx.fillRect(0, 0, size, size);

  const rghCanvas = document.createElement('canvas');
  rghCanvas.width = size;
  rghCanvas.height = size;
  const rCtx = rghCanvas.getContext('2d')!;
  rCtx.fillStyle = 'rgb(148,148,148)';
  rCtx.fillRect(0, 0, size, size);

  // Flowing wavy strands
  for (let i = 0; i < 420; i++) {
    const startX = rand() * size;
    const freq = 0.03 + rand() * 0.035;
    const amp = 4 + rand() * 9;
    const phase = rand() * Math.PI * 2;
    const lw = 0.8 + rand() * 1.9;
    const sheen = rand();

    cCtx.strokeStyle =
      sheen > 0.88
        ? 'rgba(72,56,46,0.55)'
        : sheen > 0.6
        ? 'rgba(42,32,27,0.65)'
        : 'rgba(10,8,7,0.75)';
    cCtx.lineWidth = lw;

    const bv = Math.floor(85 + sheen * 145);
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.lineWidth = lw;

    const rv = Math.floor(165 - sheen * 70); // glossy hair ridge vs darker crevice
    rCtx.strokeStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.lineWidth = lw;

    cCtx.beginPath();
    bCtx.beginPath();
    rCtx.beginPath();
    for (let y = 0; y <= size; y += 8) {
      const x = (startX + Math.sin(y * freq + phase) * amp + size) % size;
      if (y === 0) {
        cCtx.moveTo(x, y);
        bCtx.moveTo(x, y);
        rCtx.moveTo(x, y);
      } else {
        const prevX = (startX + Math.sin((y - 8) * freq + phase) * amp + size) % size;
        if (Math.abs(x - prevX) > size * 0.5) {
          cCtx.moveTo(x, y);
          bCtx.moveTo(x, y);
          rCtx.moveTo(x, y);
        } else {
          cCtx.lineTo(x, y);
          bCtx.lineTo(x, y);
          rCtx.lineTo(x, y);
        }
      }
    }
    cCtx.stroke();
    bCtx.stroke();
    rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = Math.min(8, maxAnisotropy);

  const bumpMap = new THREE.CanvasTexture(bmpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rghCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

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
 * Crisp white woven cotton uniform shirt texture with soft creases & subtle seam detail.
 */
export function createShirtTextures(maxAnisotropy = 4): CharacterPBRTextures {
  const size = 256;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;
  cCtx.fillStyle = '#f2f4fa';
  cCtx.fillRect(0, 0, size, size);

  // Soft diagonal cotton fabric folds / subtle shading
  for (let i = 0; i < 9; i++) {
    const y = (i / 9) * size;
    const g = cCtx.createLinearGradient(0, y, 0, y + 32);
    g.addColorStop(0, 'rgba(205,213,230,0)');
    g.addColorStop(0.5, 'rgba(205,213,230,0.28)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(0, y, size, 32);
  }

  // Fine woven cotton cross-hatch
  cCtx.fillStyle = 'rgba(186,196,216,0.10)';
  for (let y = 0; y < size; y += 3) {
    cCtx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 3) {
    cCtx.fillRect(x, 0, 1, size);
  }

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = size;
  bmpCanvas.height = size;
  const bCtx = bmpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Gentle fold ridges in bump map
  for (let i = 0; i < 9; i++) {
    const y = (i / 9) * size;
    const g = bCtx.createLinearGradient(0, y, 0, y + 32);
    g.addColorStop(0, 'rgba(128,128,128,0)');
    g.addColorStop(0.5, 'rgba(104,104,104,0.65)');
    g.addColorStop(1, 'rgba(150,150,150,0.35)');
    bCtx.fillStyle = g;
    bCtx.fillRect(0, y, size, 32);
  }
  bCtx.fillStyle = 'rgba(160,160,160,0.18)';
  for (let y = 0; y < size; y += 3) {
    bCtx.fillRect(0, y, size, 1);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = Math.min(8, maxAnisotropy);

  const bumpMap = new THREE.CanvasTexture(bmpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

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
 * Crisp navy & light-blue/white diagonal striped school uniform tie texture.
 */
export function createUniformTieTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich navy fabric base
  ctx.fillStyle = '#182848';
  ctx.fillRect(0, 0, size, size);

  // Diagonal woven stripes (matching the realistic Indian school tie in reference)
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-Math.PI / 4);
  for (let y = -size; y < size; y += 34) {
    ctx.fillStyle = '#4e79b8';
    ctx.fillRect(-size, y, size * 2, 7);
    ctx.fillStyle = '#d9e4f5';
    ctx.fillRect(-size, y + 7, size * 2, 3);
    ctx.fillStyle = '#243c6b';
    ctx.fillRect(-size, y + 18, size * 2, 4);
  }
  ctx.restore();

  // Silk diagonal rib micro-texture
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let i = -size; i < size * 2; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - size * 0.4, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Realistic human eye texture with warm sclera, dark limbal ring,
 * radial espresso-brown iris fibers, deep pupil, and tiny soft catchlight.
 */
export function createEyeTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft sclera (slightly warm off-white, shaded near edges)
  const sc = ctx.createRadialGradient(size / 2, size / 2, 42, size / 2, size / 2, size * 0.56);
  sc.addColorStop(0, '#f7f5f1');
  sc.addColorStop(0.75, '#ebe4dc');
  sc.addColorStop(1, '#c8b6ab');
  ctx.fillStyle = sc;
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const irisR = size * 0.24;

  // Limbal ring (outer dark edge of iris)
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fillStyle = '#19110d';
  ctx.fill();

  // Warm dark brown iris body
  const irGrad = ctx.createRadialGradient(cx, cy, irisR * 0.25, cx, cy, irisR * 0.96);
  irGrad.addColorStop(0, '#4a2d1b');
  irGrad.addColorStop(0.6, '#2d1a10');
  irGrad.addColorStop(1, '#140c08');
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.93, 0, Math.PI * 2);
  ctx.fillStyle = irGrad;
  ctx.fill();

  // Subtle radial iris fibers
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(130,82,48,0.28)' : 'rgba(20,12,8,0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (irisR * 0.36), cy + Math.sin(a) * (irisR * 0.36));
    ctx.lineTo(cx + Math.cos(a) * (irisR * 0.88), cy + Math.sin(a) * (irisR * 0.88));
    ctx.stroke();
  }

  // Deep black pupil
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = '#070505';
  ctx.fill();

  // Crisp window-shaped corneal catchlight
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(cx - irisR * 0.32, cy - irisR * 0.34, 7.5, 5.5, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.arc(cx + irisR * 0.28, cy + irisR * 0.26, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Subtle upper lid AO shadow band
  const lidAO = ctx.createLinearGradient(0, 0, 0, size * 0.46);
  lidAO.addColorStop(0, 'rgba(30,18,12,0.28)');
  lidAO.addColorStop(1, 'rgba(30,18,12,0)');
  ctx.fillStyle = lidAO;
  ctx.fillRect(0, 0, size, size * 0.46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Natural soft lip shading texture (no flat boxy mouth line).
 */
export function createLipTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#8d534a');
  grad.addColorStop(0.45, '#6a3832');
  grad.addColorStop(0.55, '#9d6056');
  grad.addColorStop(1, '#ae7263');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft gloss highlight on lower lip center
  const hl = ctx.createRadialGradient(w * 0.5, h * 0.72, 2, w * 0.5, h * 0.72, 26);
  hl.addColorStop(0, 'rgba(255,215,205,0.28)');
  hl.addColorStop(1, 'rgba(255,215,205,0)');
  ctx.fillStyle = hl;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
