import * as THREE from 'three';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface WoodTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createDeskWoodTextures(maxAnisotropy: number): WoodTextureSet {
  const w = 1024;
  const h = 1024;
  const rand = seededRandom(4207);

  // Albedo canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  // Roughness canvas (linear: darker = shinier varnish, lighter = matte scratch)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d')!;

  // Bump canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  // Base warm teak/walnut gradient matching Image 1
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#784824');
  grad.addColorStop(0.45, '#6b3e1f');
  grad.addColorStop(1, '#583118');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  rctx.fillStyle = 'rgb(88, 88, 88)'; // ~0.34 glossy worn varnish
  rctx.fillRect(0, 0, w, h);

  bctx.fillStyle = 'rgb(140, 140, 140)';
  bctx.fillRect(0, 0, w, h);

  // Subtle planks running left-to-right (horizontal grain matching Image 1)
  const plankCount = 4;
  const plankH = h / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    const toneShift = (rand() - 0.5) * 18;
    ctx.fillStyle = `rgba(${toneShift > 0 ? 150 : 40}, ${toneShift > 0 ? 90 : 20}, ${toneShift > 0 ? 40 : 10}, ${Math.abs(toneShift) / 140})`;
    ctx.fillRect(0, y0, w, plankH);

    // Grain fibers along X
    for (let i = 0; i < 240; i++) {
      const gy = y0 + rand() * plankH;
      const alpha = 0.04 + rand() * 0.14;
      const dark = rand() > 0.35;
      ctx.strokeStyle = dark
        ? `rgba(38, 18, 7, ${alpha})`
        : `rgba(176, 118, 66, ${alpha * 0.8})`;
      ctx.lineWidth = 0.8 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      const amp = 2 + rand() * 8;
      const freq = 0.004 + rand() * 0.01;
      const phase = rand() * Math.PI * 2;
      for (let x = 0; x <= w; x += 64) {
        ctx.lineTo(x, gy + Math.sin(x * freq + phase) * amp);
      }
      ctx.stroke();

      rctx.strokeStyle = dark ? `rgba(125,125,125,${alpha * 0.8})` : `rgba(68,68,68,${alpha * 0.8})`;
      rctx.lineWidth = 1.2;
      rctx.beginPath();
      rctx.moveTo(0, gy);
      rctx.lineTo(w, gy + Math.sin(phase) * 2);
      rctx.stroke();
    }

    // Plank seam line
    if (p > 0) {
      ctx.fillStyle = 'rgba(22, 10, 4, 0.55)';
      ctx.fillRect(0, y0 - 1.5, w, 3);
      rctx.fillStyle = 'rgb(200, 200, 200)';
      rctx.fillRect(0, y0 - 1.5, w, 3);
      bctx.fillStyle = 'rgb(40, 40, 40)';
      bctx.fillRect(0, y0 - 2, w, 4);
    }
  }

  // Sun-bleached center sheen & worn desk edge patches
  const wear = ctx.createRadialGradient(w * 0.42, h * 0.5, 40, w * 0.45, h * 0.52, w * 0.48);
  wear.addColorStop(0, 'rgba(182, 126, 74, 0.19)');
  wear.addColorStop(0.6, 'rgba(145, 92, 48, 0.06)');
  wear.addColorStop(1, 'rgba(30, 14, 6, 0.18)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, w, h);

  // Authentic scratches from years of school use & pen battles!
  for (let i = 0; i < 480; i++) {
    const sx = rand() * w;
    const sy = rand() * h;
    const len = 8 + rand() * 85;
    const angle = (rand() - 0.5) * 0.9 + (rand() > 0.78 ? Math.PI * 0.42 : 0);
    const ex = sx + Math.cos(angle) * len;
    const ey = sy + Math.sin(angle) * len;
    const bright = rand() > 0.35;
    const alpha = 0.1 + rand() * 0.28;

    ctx.strokeStyle = bright
      ? `rgba(218, 178, 130, ${alpha})`
      : `rgba(34, 15, 5, ${alpha})`;
    ctx.lineWidth = 0.5 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    rctx.strokeStyle = `rgba(210, 210, 210, ${Math.min(0.85, alpha * 2.2)})`;
    rctx.lineWidth = 1.1;
    rctx.beginPath();
    rctx.moveTo(sx, sy);
    rctx.lineTo(ex, ey);
    rctx.stroke();

    bctx.strokeStyle = bright ? 'rgba(85,85,85,0.65)' : 'rgba(60,60,60,0.65)';
    bctx.lineWidth = 1.0;
    bctx.beginPath();
    bctx.moveTo(sx, sy);
    bctx.lineTo(ex, ey);
    bctx.stroke();
  }

  // Subtle wood knots
  for (let k = 0; k < 5; k++) {
    const kx = 100 + rand() * (w - 200);
    const ky = 80 + rand() * (h - 160);
    const rx = 18 + rand() * 24;
    const ry = 8 + rand() * 12;
    ctx.save();
    ctx.translate(kx, ky);
    ctx.scale(rx / ry, 1);
    const kg = ctx.createRadialGradient(0, 0, 1, 0, 0, ry);
    kg.addColorStop(0, 'rgba(32, 14, 5, 0.72)');
    kg.addColorStop(0.55, 'rgba(72, 38, 16, 0.32)');
    kg.addColorStop(1, 'rgba(72, 38, 16, 0)');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.arc(0, 0, ry, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Faint classic school ink smudges
  for (let i = 0; i < 18; i++) {
    const ix = 100 + rand() * (w - 200);
    const iy = 100 + rand() * (h - 200);
    const r = 3 + rand() * 11;
    const ig = ctx.createRadialGradient(ix, iy, 0, ix, iy, r);
    ig.addColorStop(0, 'rgba(20, 32, 68, 0.16)');
    ig.addColorStop(1, 'rgba(20, 32, 68, 0)');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(ix, iy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle edge scuffing around perimeter
  const edgeGrad = ctx.createLinearGradient(0, h - 70, 0, h);
  edgeGrad.addColorStop(0, 'rgba(215, 175, 128, 0)');
  edgeGrad.addColorStop(1, 'rgba(215, 175, 128, 0.16)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, h - 70, w, 70);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

export function createBenchWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const rand = seededRandom(913);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9a6536';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 120; i++) {
    const y = rand() * h;
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(65, 36, 14, 0.18)' : 'rgba(210, 155, 96, 0.14)';
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + (rand() - 0.5) * 6);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createChalkboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const rand = seededRandom(3311);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich deep Indian classroom slate green
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#2a4536');
  bg.addColorStop(0.5, '#253e31');
  bg.addColorStop(1, '#1f362a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft cloudy chalk dust streaks from erasing
  for (let i = 0; i < 55; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const rx = 50 + rand() * 140;
    const ry = 24 + rand() * 75;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    g.addColorStop(0, `rgba(218, 228, 220, ${0.03 + rand() * 0.055})`);
    g.addColorStop(1, 'rgba(218, 228, 220, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Faint wiped eraser marks on left half
  ctx.save();
  ctx.strokeStyle = 'rgba(220, 232, 222, 0.09)';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const x1 = 40 + rand() * 440;
    const y1 = 60 + rand() * 340;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + 90 + rand() * 110, y1 - 20 + rand() * 40);
    ctx.stroke();
  }
  ctx.restore();

  // "Dream Big..." + chalk smiley matching Image 1!
  ctx.save();
  ctx.fillStyle = 'rgba(232, 240, 234, 0.82)';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.25)';
  ctx.shadowBlur = 2;
  ctx.font = 'italic 500 56px Georgia, "Times New Roman", serif';
  ctx.fillText('Dream Big...', 650, 285);

  // Small cute chalk smiley
  const smx = 915;
  const smy = 338;
  ctx.strokeStyle = 'rgba(232, 240, 234, 0.72)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(smx - 10, smy - 12, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(smx + 10, smy - 12, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(smx, smy - 4, 15, 0.2 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const rand = seededRandom(510);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8aa86';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const shade = Math.round((rand() - 0.5) * 16);
      ctx.fillStyle = `rgb(${202 + shade}, ${172 + shade}, ${136 + shade})`;
      ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
    }
  }
  // Subtle terrazzo speckles
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,245,230,0.22)' : 'rgba(110,82,52,0.16)';
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 3);
  }
  // Grout lines
  ctx.strokeStyle = 'rgba(118, 92, 64, 0.45)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const rand = seededRandom(1729);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm sunlit Indian classroom cream upper wall & muted sage lower dado
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#eee2c9');
  g.addColorStop(0.62, '#e4d5b6');
  g.addColorStop(0.63, '#b8b694');
  g.addColorStop(1, '#9f9e7e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle plaster grain
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,238,0.12)' : 'rgba(90,78,58,0.06)';
    ctx.fillRect(rand() * w, rand() * h, 3 + rand() * 5, 3 + rand() * 5);
  }

  // Painted dado trim stripe
  ctx.fillStyle = '#7e7d5f';
  ctx.fillRect(0, h * 0.62, w, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTieTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182442';
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = '#d6d4cf';
  ctx.lineWidth = 10;
  for (let y = -128; y < 384; y += 34) {
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.lineTo(148, y + 72);
    ctx.stroke();
  }
  ctx.strokeStyle = '#3b4f7c';
  ctx.lineWidth = 3;
  for (let y = -112; y < 384; y += 34) {
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.lineTo(148, y + 72);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBackpackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1c1f24';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle nylon weave
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 256, 1);
  }

  // Front logo text + swoosh accent matching Image 1
  ctx.fillStyle = '#dce2ea';
  ctx.font = 'italic 800 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NIKE', 128, 118);

  ctx.strokeStyle = '#dce2ea';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(92, 134);
  ctx.quadraticCurveTo(106, 154, 168, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGlobeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Rich classroom ocean blue
  ctx.fillStyle = '#1976b8';
  ctx.fillRect(0, 0, 512, 256);

  // Grid lines
  ctx.strokeStyle = 'rgba(195, 232, 255, 0.25)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Stylized warm green/tan landmasses
  const drawLand = (pts: [number, number][], color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
  };

  drawLand([[60, 48], [130, 42], [150, 92], [118, 120], [72, 108]], '#6ab04c');
  drawLand([[118, 130], [152, 148], [138, 212], [110, 200], [104, 158]], '#86c459');
  drawLand([[228, 44], [335, 36], [392, 74], [362, 122], [295, 118], [244, 92]], '#74b855');
  drawLand([[248, 104], [298, 112], [296, 178], [268, 204], [242, 158]], '#9ccc65');
  drawLand([[374, 152], [430, 150], [436, 192], [386, 196]], '#8ac95e');
  // India highlight!
  drawLand([[312, 104], [332, 104], [322, 144]], '#e5c158');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(18, 10, 4, 0.55)');
  g.addColorStop(0.55, 'rgba(18, 10, 4, 0.24)');
  g.addColorStop(1, 'rgba(18, 10, 4, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createWindowSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#c8e6ff');
  g.addColorStop(0.52, '#f4f9ff');
  g.addColorStop(0.76, '#ffefc8');
  g.addColorStop(1, '#b6d19a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit tree silhouettes outside the classroom window
  ctx.fillStyle = 'rgba(122, 158, 96, 0.45)';
  ctx.beginPath();
  ctx.arc(90, 440, 120, 0, Math.PI * 2);
  ctx.arc(240, 460, 145, 0, Math.PI * 2);
  ctx.arc(410, 430, 130, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 248, 224, 0.85)';
  ctx.beginPath();
  ctx.arc(380, 140, 110, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPenDecalTexture(style: string): THREE.CanvasTexture | null {
  if (!['cello', 'superman', 'spider', 'lambo', 'nike'].includes(style)) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  if (style === 'cello') {
    ctx.fillStyle = '#1e50dc';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('cello', 128, 64);
  } else if (style === 'superman') {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 256, 128);
    // Red side stripes
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 56, 128);
    ctx.fillRect(200, 0, 56, 128);
    // Yellow diamond crest with S
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 24);
    ctx.lineTo(164, 54);
    ctx.lineTo(128, 104);
    ctx.lineTo(92, 54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', 128, 62);
  } else if (style === 'spider') {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 256, 128);
    // Black web lines
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 128);
      ctx.stroke();
    }
    for (let y = 0; y <= 128; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    // White spider eyes
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(104, 62, 18, 11, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(152, 62, 18, 11, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'lambo') {
    ctx.fillStyle = '#111114';
    ctx.fillRect(0, 0, 256, 128);
    // Gold shield emblem
    ctx.fillStyle = '#d99e1a';
    ctx.beginPath();
    ctx.moveTo(128, 28);
    ctx.lineTo(156, 40);
    ctx.lineTo(148, 84);
    ctx.lineTo(128, 102);
    ctx.lineTo(108, 84);
    ctx.lineTo(100, 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#111114';
    ctx.beginPath();
    ctx.moveTo(128, 36);
    ctx.lineTo(148, 45);
    ctx.lineTo(142, 78);
    ctx.lineTo(128, 92);
    ctx.lineTo(114, 78);
    ctx.lineTo(108, 45);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(128, 64, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'nike') {
    ctx.fillStyle = '#65e018';
    ctx.fillRect(0, 0, 256, 128);
    // Bold black swoosh
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(82, 58);
    ctx.quadraticCurveTo(96, 86, 178, 48);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
